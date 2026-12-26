/**
 * Katta Cloud Functions.
 *
 * The client never writes cached totals, alerts or takedowns itself — those
 * live here so a student cannot fake them. Everything is deny-by-default in
 * the database rules; the Admin SDK bypasses rules for these writes only.
 */
import { initializeApp } from 'firebase-admin/app'
import { getDatabase, ServerValue } from 'firebase-admin/database'
import { logger } from 'firebase-functions'
import {
  onValueCreated,
  onValueDeleted,
  onValueWritten
} from 'firebase-functions/v2/database'
import { onSchedule } from 'firebase-functions/v2/scheduler'

initializeApp()
const db = getDatabase()

/** How many open reports on one post before it is hidden automatically. */
const HIDE_REPORT_THRESHOLD = 3

type Row = Record<string, any>

async function bumpCount(postId: string, key: 'replies' | 'helpful', delta: number) {
  await db
    .ref(`posts/${postId}/counts/${key}`)
    .transaction((current) => Math.max(0, (typeof current === 'number' ? current : 0) + delta))
}

async function notify(uid: string, data: Row) {
  if (!uid) return
  await db.ref(`notifications/${uid}`).push({
    ...data,
    read: false,
    createdAt: ServerValue.TIMESTAMP
  })
}

/** The real author of a post — for a hidden Ask this is not `organiserId`. */
async function realAuthor(postId: string): Promise<string> {
  const post = (await db.ref(`posts/${postId}`).get()).val() as Row | null
  if (!post) return ''
  if (post.organiserId) return String(post.organiserId)
  if (post.masked) {
    const uid = (await db.ref(`maskedAuthors/${postId}/uid`).get()).val()
    return typeof uid === 'string' ? uid : ''
  }
  return ''
}

async function postTitle(postId: string): Promise<string> {
  const title = (await db.ref(`posts/${postId}/title`).get()).val()
  return typeof title === 'string' && title ? title : 'your post'
}

/* ------------------------------------------------------------------ counts */

export const onReplyCreated = onValueCreated('comments/{postId}/{commentId}', async (event) => {
  const { postId } = event.params
  const comment = event.data.val() as Row | null
  if (!comment) return

  await bumpCount(postId, 'replies', 1)

  const author = await realAuthor(postId)
  if (!author || author === comment.authorUid) return
  await notify(author, {
    type: 'reply',
    text: `${comment.authorName ?? 'Someone'} replied to “${await postTitle(postId)}”`,
    link: `/post/${postId}`
  })
})

export const onReplyDeleted = onValueDeleted('comments/{postId}/{commentId}', async (event) => {
  await bumpCount(event.params.postId, 'replies', -1)
})

export const onVoteCreated = onValueCreated('votes/{postId}/{uid}', async (event) => {
  await bumpCount(event.params.postId, 'helpful', 1)
})

export const onVoteDeleted = onValueDeleted('votes/{postId}/{uid}', async (event) => {
  await bumpCount(event.params.postId, 'helpful', -1)
})

/* ---------------------------------------------------------------- accepted */

export const onAnswerAccepted = onValueWritten(
  'comments/{postId}/{commentId}',
  async (event) => {
    const before = event.data.before.val() as Row | null
    const after = event.data.after.val() as Row | null
    if (!after || after.accepted !== true) return
    if (before?.accepted === true) return

    const { postId } = event.params
    const author = String(after.authorUid ?? '')
    if (!author) return
    await notify(author, {
      type: 'accepted',
      text: `Your answer was accepted on “${await postTitle(postId)}”`,
      link: `/post/${postId}`
    })
  }
)

/* --------------------------------------------------------------- auto-hide */

export const onReportCreated = onValueCreated('reports/{reportId}', async (event) => {
  const report = event.data.val() as Row | null
  if (!report || report.resolved === true) return
  if (report.targetType !== 'post') return

  const targetId = String(report.targetId ?? '')
  if (!targetId) return

  const snap = await db.ref('reports').orderByChild('targetId').equalTo(targetId).get()
  let openReports = 0
  snap.forEach((child) => {
    const row = child.val() as Row
    if (row && row.targetType === 'post' && row.resolved !== true) openReports += 1
  })

  if (openReports < HIDE_REPORT_THRESHOLD) return

  const kattaId = (await db.ref(`posts/${targetId}/kattaId`).get()).val()
  await db.ref(`posts/${targetId}/status`).set('removed')
  await db.ref(`feed/${targetId}`).remove()
  if (typeof kattaId === 'string' && kattaId) {
    await db.ref(`kattaFeed/${kattaId}/${targetId}`).remove()
  }
  logger.info(`Auto-hid post ${targetId} after ${openReports} open reports`)
})

/* ------------------------------------------------------------------ polls */

/** Recount a poll from scratch. Cheap at class scale, always correct. */
async function recountPoll(postId: string) {
  const poll = (await db.ref(`posts/${postId}/poll`).get()).val() as Row | null
  if (!poll || !Array.isArray(poll.options)) return

  const votesSnap = await db.ref(`pollVotes/${postId}`).get()
  const tally: Record<string, number> = {}
  votesSnap.forEach((child) => {
    const vote = child.val() as Row
    if (vote && typeof vote.optionId === 'string') {
      tally[vote.optionId] = (tally[vote.optionId] ?? 0) + 1
    }
  })

  const updates: Row = {}
  poll.options.forEach((option: Row, index: number) => {
    if (!option || option.id === undefined) return
    updates[`posts/${postId}/poll/options/${index}/votes`] = tally[String(option.id)] ?? 0
  })
  if (Object.keys(updates).length) await db.ref().update(updates)
}

export const onPollVoteWritten = onValueWritten(
  'pollVotes/{postId}/{uid}',
  async (event) => {
    await recountPoll(event.params.postId)
  }
)

/* --------------------------------------------------------------- reminders */

/** Once a day, remind everyone going to an event that starts tomorrow. */
export const eventReminders = onSchedule('every day 08:00', async () => {
  const now = Date.now()
  const horizon = now + 24 * 60 * 60 * 1000

  const snap = await db.ref('posts').orderByChild('status').equalTo('approved').get()
  const jobs: Promise<void>[] = []

  snap.forEach((child) => {
    const post = child.val() as Row
    if (post.type !== 'event') return
    if (typeof post.eventDate !== 'number') return
    if (post.eventDate < now || post.eventDate > horizon) return

    const going = post.going as Row | undefined
    if (!going) return
    const title = typeof post.title === 'string' ? post.title : 'an event'
    Object.keys(going).forEach((uid) => {
      jobs.push(
        notify(uid, {
          type: 'reminder',
          text: `Tomorrow: ${title}`,
          link: `/post/${child.key}`
        })
      )
    })
  })

  await Promise.all(jobs)
  logger.info(`Sent ${jobs.length} event reminders`)
})
