// Realtime Database access for profiles, kattas, posts, replies, alerts, notes
// and reports. (v1 called this file firestore.ts; it has always spoken to the
// Realtime Database, so v2 renames it to db.ts as the plan asks.)
import {
  equalTo,
  get,
  limitToLast,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
  type DataSnapshot,
  type Unsubscribe
} from 'firebase/database'
import { db } from '../firebase'
import { CAMPUS_KATTA_ID, DEPARTMENTS, INTEREST_KATTAS, KATTA_SEEDS } from '../data/constants'
import type {
  AppNotification,
  AppUser,
  Audience,
  Comment,
  Katta,
  Note,
  NoteRequest,
  Poll,
  Post,
  PostStatus,
  PublicEvent,
  Report,
  TeamInfo
} from '../data/types'

const PAGE_SIZE = 10

export interface FeedCursor {
  at: number
  id: string
}

export interface FeedPage {
  posts: Post[]
  cursor: FeedCursor | null
  hasMore: boolean
}

type Row = Record<string, unknown>

function rows(snap: DataSnapshot): { id: string; value: Row }[] {
  const list: { id: string; value: Row }[] = []
  snap.forEach((child) => {
    if (child.key) list.push({ id: child.key, value: (child.val() ?? {}) as Row })
  })
  return list
}

function keys(snap: DataSnapshot): string[] {
  return rows(snap).map((row) => row.id)
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string')
  if (value && typeof value === 'object') {
    return Object.values(value).filter((item): item is string => typeof item === 'string')
  }
  return []
}

function time(value: unknown): number | null {
  return typeof value === 'number' ? value : null
}

function toUser(uid: string, value: Row): AppUser {
  return {
    uid,
    name: String(value.name ?? ''),
    email: String(value.email ?? ''),
    department: String(value.department ?? ''),
    year: String(value.year ?? ''),
    skills: asStringList(value.skills),
    photoURL: typeof value.photoURL === 'string' ? value.photoURL : null,
    isModerator: value.isModerator === true,
    onboardingComplete: value.onboardingComplete === true,
    createdAt: time(value.createdAt)
  }
}

function toAudience(value: unknown): Audience {
  const audience = (value ?? {}) as Partial<Audience>
  return {
    all: audience.all === true,
    departments: asStringList(audience.departments),
    years: asStringList(audience.years)
  }
}

function toPost(id: string, value: Row): Post {
  return {
    id,
    title: String(value.title ?? ''),
    body: String(value.body ?? ''),
    type: (value.type as Post['type']) ?? 'notice',
    posterUrl: typeof value.posterUrl === 'string' ? value.posterUrl : null,
    media: asStringList(value.media),
    subject: typeof value.subject === 'string' ? value.subject : null,
    team: (value.team as TeamInfo | null) ?? null,
    counts: (value.counts as Post['counts']) ?? null,
    eventDate: time(value.eventDate),
    lastDate: time(value.lastDate),
    link: typeof value.link === 'string' ? value.link : null,
    audience: toAudience(value.audience),
    kattaId: typeof value.kattaId === 'string' ? value.kattaId : null,
    acceptedCommentId:
      typeof value.acceptedCommentId === 'string' ? value.acceptedCommentId : null,
    poll: (value.poll as Post['poll']) ?? null,
    masked: value.masked === true,
    organiserId: String(value.organiserId ?? ''),
    organiserName: String(value.organiserName ?? ''),
    organiserVerified: value.organiserVerified === true,
    status: (value.status as PostStatus) ?? 'pending',
    createdAt: time(value.createdAt)
  }
}

function toComment(id: string, value: Row): Comment {
  return {
    id,
    authorUid: String(value.authorUid ?? ''),
    authorName: String(value.authorName ?? ''),
    body: String(value.body ?? ''),
    parentId: typeof value.parentId === 'string' ? value.parentId : null,
    accepted: value.accepted === true,
    createdAt: time(value.createdAt)
  }
}

function toNote(id: string, value: Row): Note {
  return {
    id,
    title: String(value.title ?? ''),
    department: String(value.department ?? ''),
    year: String(value.year ?? ''),
    semester: typeof value.semester === 'number' ? value.semester : 0,
    subject: String(value.subject ?? ''),
    type: (value.type as Note['type']) ?? 'notes',
    fileUrl: String(value.fileUrl ?? ''),
    fileName: String(value.fileName ?? ''),
    uploadedBy: String(value.uploadedBy ?? ''),
    uploadedByName: String(value.uploadedByName ?? ''),
    createdAt: time(value.createdAt)
  }
}

function toNoteRequest(id: string, value: Row): NoteRequest {
  return {
    id,
    department: String(value.department ?? ''),
    year: String(value.year ?? ''),
    semester: typeof value.semester === 'number' ? value.semester : 0,
    subject: String(value.subject ?? ''),
    note: String(value.note ?? ''),
    requesterId: String(value.requesterId ?? ''),
    requesterName: String(value.requesterName ?? ''),
    filledBy: typeof value.filledBy === 'string' ? value.filledBy : null,
    createdAt: time(value.createdAt)
  }
}

function toReport(id: string, value: Row): Report {
  return {
    id,
    targetType: value.targetType === 'comment' ? 'comment' : 'post',
    targetId: String(value.targetId ?? ''),
    reason: String(value.reason ?? ''),
    reporterId: String(value.reporterId ?? ''),
    createdAt: time(value.createdAt),
    resolved: value.resolved === true
  }
}

function toNotification(id: string, value: Row): AppNotification {
  return {
    id,
    type: (value.type as AppNotification['type']) ?? 'notice',
    text: String(value.text ?? ''),
    link: typeof value.link === 'string' ? value.link : null,
    createdAt: time(value.createdAt),
    read: value.read === true
  }
}

/* ------------------------------------------------------------------ users */

export async function getUserProfile(uid: string): Promise<AppUser | null> {
  const snap = await get(ref(db, `users/${uid}`))
  return snap.exists() ? toUser(uid, snap.val() as Row) : null
}

export function subscribeUserProfile(uid: string, cb: (user: AppUser | null) => void): Unsubscribe {
  return onValue(
    ref(db, `users/${uid}`),
    (snap) => cb(snap.exists() ? toUser(uid, snap.val() as Row) : null),
    (error) => console.error(error)
  )
}

export interface ProfileInput {
  name: string
  email: string
  department: string
  year: string
}

/** Creates the profile the first time a verified user signs in. */
export async function ensureUserProfile(
  uid: string,
  input: Partial<ProfileInput> & { email: string }
): Promise<{ user: AppUser; created: boolean }> {
  const existing = await getUserProfile(uid)
  if (existing) return { user: existing, created: false }

  const data = {
    name: input.name ?? '',
    email: input.email.toLowerCase(),
    department: input.department ?? '',
    year: input.year ?? '',
    skills: [] as string[],
    photoURL: null,
    // Role is granted only by an admin in the Firebase console; never self-set.
    isModerator: false,
    onboardingComplete: Boolean(input.name && input.department && input.year),
    createdAt: serverTimestamp()
  }
  await set(ref(db, `users/${uid}`), data)
  return { user: toUser(uid, { ...data, createdAt: Date.now() }), created: true }
}

export async function updateUserProfile(uid: string, patch: Partial<AppUser>): Promise<void> {
  const { uid: _uid, createdAt: _createdAt, ...rest } = patch
  const defined = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined))
  if (Object.keys(defined).length === 0) return
  await update(ref(db, `users/${uid}`), defined)
}

/* ------------------------------------------------------------- departments */

export async function getDepartments() {
  try {
    const snap = await get(ref(db, 'departments'))
    if (!snap.exists()) return DEPARTMENTS
    const list = rows(snap).map(({ id, value }) => ({ id, ...value })) as typeof DEPARTMENTS
    return list.length ? list : DEPARTMENTS
  } catch {
    return DEPARTMENTS
  }
}

/** Writes the bundled department list so an admin can edit it in the console. */
export async function seedDepartments(): Promise<void> {
  const updates: Record<string, (typeof DEPARTMENTS)[number]> = {}
  DEPARTMENTS.forEach((department) => {
    updates[`departments/${department.id}`] = department
  })
  await update(ref(db), updates)
}

/* ----------------------------------------------------------------- kattas */

/** The Kattas to show. Reads `kattas`; falls back to the bundled seeds. */
export async function getKattas(): Promise<Katta[]> {
  try {
    const snap = await get(ref(db, 'kattas'))
    if (!snap.exists()) return KATTA_SEEDS
    const list = rows(snap).map(({ id, value }) => ({
      id,
      type: (value.type as Katta['type']) ?? 'interest',
      name: String(value.name ?? id),
      about: String(value.about ?? ''),
      deptId: typeof value.deptId === 'string' ? value.deptId : null
    }))
    return list.length ? list : KATTA_SEEDS
  } catch {
    return KATTA_SEEDS
  }
}

/** Seeds campus, department and interest Kattas. Safe to run more than once. */
export async function seedKattas(): Promise<void> {
  const updates: Record<string, Katta> = {}
  KATTA_SEEDS.forEach((katta) => {
    updates[`kattas/${katta.id}`] = katta
  })
  await update(ref(db), updates)
}

/** Katta ids the student has joined. */
export async function getMemberships(uid: string): Promise<string[]> {
  const snap = await get(ref(db, `memberships/${uid}`))
  return keys(snap)
}

export async function joinKatta(uid: string, kattaId: string): Promise<void> {
  await update(ref(db), {
    [`memberships/${uid}/${kattaId}`]: true,
    [`kattaMembers/${kattaId}/${uid}`]: { at: serverTimestamp() }
  })
}

export async function leaveKatta(uid: string, kattaId: string): Promise<void> {
  await update(ref(db), {
    [`memberships/${uid}/${kattaId}`]: null,
    [`kattaMembers/${kattaId}/${uid}`]: null
  })
}

/** Uids in a Katta. Used to count members; names come from posts, never the users node. */
export async function getKattaMembers(kattaId: string): Promise<string[]> {
  const snap = await get(ref(db, `kattaMembers/${kattaId}`))
  return keys(snap)
}

/* ------------------------------------------------------------------- feed */

/** Feed targeting tokens stored on each post. */
export function buildFeedKeys(audience: Audience): string[] {
  if (audience.all) return ['all']
  const k: string[] = []
  audience.departments.forEach((department) => k.push(`dept:${department}`))
  audience.years.forEach((year) => k.push(`year:${year}`))
  return k.length ? k : ['all']
}

export function viewerKeys(department: string, year: string): string[] {
  return ['all', `dept:${department}`, `year:${year}`]
}

function matchesViewer(
  post: Post,
  feedKeys: string[],
  viewer: { department: string; year: string }
): boolean {
  if (post.audience.all) return true
  const mine = new Set(viewerKeys(viewer.department, viewer.year))
  return feedKeys.some((key) => mine.has(key))
}

function pagePosts(
  posts: Post[],
  field: 'createdAt' | 'eventDate',
  direction: 'asc' | 'desc',
  cursor: FeedCursor | null
): FeedPage {
  const sorted = [...posts].sort((a, b) => {
    const delta = (a[field] ?? 0) - (b[field] ?? 0)
    if (delta !== 0) return direction === 'asc' ? delta : -delta
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
  const index = cursor ? sorted.findIndex((post) => post.id === cursor.id) : -1
  const start = cursor ? (index >= 0 ? index + 1 : sorted.length) : 0
  const slice = sorted.slice(start, start + PAGE_SIZE)
  const last = slice[slice.length - 1]
  const hasMore = start + PAGE_SIZE < sorted.length
  return {
    posts: slice,
    cursor: hasMore && last ? { at: last[field] ?? 0, id: last.id } : null,
    hasMore
  }
}

async function readFeed(): Promise<{ post: Post; feedKeys: string[] }[]> {
  const snap = await get(ref(db, 'feed'))
  return rows(snap).map(({ id, value }) => ({
    post: toPost(id, value),
    feedKeys: asStringList(value.feedKeys)
  }))
}

/**
 * One page of approved posts.
 * `everything` shows the whole college; otherwise the viewer's department and year.
 */
export async function fetchFeedPage(
  viewer: { department: string; year: string },
  everything: boolean,
  cursor: FeedCursor | null = null
): Promise<FeedPage> {
  const items = await readFeed()
  const posts = items
    .filter((item) => item.post.status === 'approved')
    .filter((item) => everything || matchesViewer(item.post, item.feedKeys, viewer))
    .map((item) => item.post)
  return pagePosts(posts, 'createdAt', 'desc', cursor)
}

/** Approved events, soonest first. */
export async function fetchUpcomingEvents(
  viewer: { department: string; year: string },
  everything: boolean,
  cursor: FeedCursor | null = null
): Promise<FeedPage> {
  const items = await readFeed()
  const posts = items
    .filter((item) => item.post.status === 'approved' && item.post.type === 'event')
    .filter((item) => everything || matchesViewer(item.post, item.feedKeys, viewer))
    .map((item) => item.post)
  return pagePosts(posts, 'eventDate', 'asc', cursor)
}

/** One page from a single Katta, newest first. */
export async function fetchKattaFeed(
  kattaId: string,
  type: Post['type'] | null,
  cursor: FeedCursor | null = null
): Promise<FeedPage> {
  const snap = await get(ref(db, `kattaFeed/${kattaId}`))
  const ids = keys(snap)
  const posts = (await Promise.all(ids.map((id) => getPost(id)))).filter(
    (post): post is Post => post !== null && post.status === 'approved'
  )
  const filtered = type ? posts.filter((post) => post.type === type) : posts
  return pagePosts(filtered, 'createdAt', 'desc', cursor)
}

export async function getPost(id: string): Promise<Post | null> {
  const snap = await get(ref(db, `posts/${id}`))
  return snap.exists() ? toPost(id, snap.val() as Row) : null
}

export interface CreatePostInput {
  title: string
  body: string
  type: Post['type']
  posterUrl: string | null
  eventDate: Date | null
  lastDate: Date | null
  link: string | null
  audience: Audience
  kattaId?: string | null
  media?: string[]
  subject?: string | null
  team?: TeamInfo | null
  poll?: Poll | null
  masked?: boolean
}

/** Campus-wide events and notices from ordinary students wait for a moderator. */
function needsApproval(input: CreatePostInput, author: AppUser): boolean {
  if (author.isModerator) return false
  const campusWide = input.audience.all
  return campusWide && (input.type === 'notice' || input.type === 'event')
}

function resolveKattaId(input: CreatePostInput): string {
  if (input.kattaId) return input.kattaId
  if (!input.audience.all && input.audience.departments.length === 1) {
    return input.audience.departments[0]
  }
  return CAMPUS_KATTA_ID
}

export async function createPost(input: CreatePostInput, author: AppUser): Promise<string> {
  const id = push(ref(db, 'posts')).key
  if (!id) throw new Error('Could not create a post id.')
  const status: PostStatus = needsApproval(input, author) ? 'pending' : 'approved'
  const kattaId = resolveKattaId(input)
  const masked = input.masked === true && input.type === 'ask'
  const payload = {
    title: input.title.trim(),
    body: input.body.trim(),
    type: input.type,
    posterUrl: input.posterUrl,
    media: input.media ?? [],
    subject: input.subject ?? null,
    team: input.team ?? null,
    poll: input.poll ?? null,
    counts: { replies: 0, helpful: 0 },
    eventDate: input.eventDate ? input.eventDate.getTime() : null,
    lastDate: input.lastDate ? input.lastDate.getTime() : null,
    link: input.link?.trim() || null,
    audience: input.audience,
    feedKeys: buildFeedKeys(input.audience),
    kattaId,
    // A hidden Ask keeps the author's name off the public post.
    masked,
    organiserId: masked ? '' : author.uid,
    organiserName: masked ? 'Student' : author.name,
    organiserVerified: !masked,
    status,
    createdAt: serverTimestamp()
  }
  const updates: Record<string, unknown> = {
    [`posts/${id}`]: payload,
    // `userPosts` stays private even for a hidden Ask, so the asker can find it.
    [`userPosts/${author.uid}/${id}`]: true
  }
  if (masked) {
    // The real author is readable by moderators only (see rules).
    updates[`maskedAuthors/${id}`] = { uid: author.uid, at: serverTimestamp() }
  }
  if (status === 'approved') {
    updates[`feed/${id}`] = payload
    updates[`kattaFeed/${kattaId}/${id}`] = { createdAt: serverTimestamp() }
  }
  await update(ref(db), updates)
  return id
}

export async function setPostStatus(id: string, status: PostStatus): Promise<void> {
  const snap = await get(ref(db, `posts/${id}`))
  if (!snap.exists()) return
  const { going: _going, ...rest } = snap.val() as Row & { going?: unknown }
  const value: Row = { ...rest, status }
  const kattaId = typeof rest.kattaId === 'string' ? rest.kattaId : CAMPUS_KATTA_ID
  const approving = status === 'approved'
  await update(ref(db), {
    [`posts/${id}/status`]: status,
    [`feed/${id}`]: approving ? value : null,
    [`kattaFeed/${kattaId}/${id}`]: approving
      ? { createdAt: rest.createdAt ?? serverTimestamp() }
      : null
  })
}

/* ----------------------------------------------------- replies (comments) */

export async function fetchComments(postId: string): Promise<Comment[]> {
  const snap = await get(ref(db, `comments/${postId}`))
  return rows(snap)
    .map(({ id, value }) => toComment(id, value))
    .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
}

export async function addComment(
  postId: string,
  author: { uid: string; name: string },
  body: string,
  parentId: string | null = null
): Promise<void> {
  const trimmed = body.trim()
  if (!trimmed) return
  const id = push(ref(db, `comments/${postId}`)).key
  if (!id) throw new Error('Could not create a reply id.')
  await set(ref(db, `comments/${postId}/${id}`), {
    authorUid: author.uid,
    authorName: author.name,
    body: trimmed.slice(0, 2000),
    parentId,
    accepted: false,
    createdAt: serverTimestamp()
  })
}

/** Only the asker can mark one answer as accepted. */
export async function setAcceptedAnswer(
  postId: string,
  commentId: string | null
): Promise<void> {
  await update(ref(db), {
    [`posts/${postId}/acceptedCommentId`]: commentId,
    [`comments/${postId}/${commentId ?? '_none_'}/accepted`]: commentId ? true : null
  })
}

/* ------------------------------------------------------- votes (Helpful) */

export async function isHelpful(postId: string, uid: string): Promise<boolean> {
  const snap = await get(ref(db, `votes/${postId}/${uid}`))
  return snap.exists()
}

export async function setHelpful(postId: string, uid: string, on: boolean): Promise<void> {
  await set(ref(db, `votes/${postId}/${uid}`), on ? { uid, at: serverTimestamp() } : null)
}

export async function getHelpfulCount(postId: string): Promise<number> {
  const snap = await get(ref(db, `votes/${postId}`))
  return snap.exists() ? snap.size : 0
}

/* ------------------------------------------------------------------ polls */

export async function getPollVote(postId: string, uid: string): Promise<string | null> {
  const snap = await get(ref(db, `pollVotes/${postId}/${uid}/optionId`))
  return typeof snap.val() === 'string' ? (snap.val() as string) : null
}

/** One vote per student. Cloud Functions keep the tally on the post itself. */
export async function setPollVote(postId: string, optionId: string, uid: string): Promise<void> {
  await set(ref(db, `pollVotes/${postId}/${uid}`), {
    optionId,
    at: serverTimestamp()
  })
}

/* ------------------------------------------------------ going / reminders */

export async function isGoing(postId: string, uid: string): Promise<boolean> {
  const snap = await get(ref(db, `posts/${postId}/going/${uid}`))
  return snap.exists()
}

export async function setGoing(postId: string, uid: string, going: boolean): Promise<void> {
  await update(ref(db), {
    [`posts/${postId}/going/${uid}`]: going ? { uid, at: serverTimestamp() } : null,
    [`users/${uid}/going/${postId}`]: going ? { postId, at: serverTimestamp() } : null
  })
}

export async function getGoingCount(postId: string): Promise<number> {
  const snap = await get(ref(db, `posts/${postId}/going`))
  return snap.exists() ? snap.size : 0
}

export async function fetchGoingPosts(uid: string): Promise<Post[]> {
  const snap = await get(ref(db, `users/${uid}/going`))
  const posts = await Promise.all(rows(snap).map((row) => getPost(row.id)))
  return posts.filter((post): post is Post => post !== null)
}

/* ------------------------------------------------------------ save / share */

export async function getSavedIds(uid: string): Promise<string[]> {
  const snap = await get(ref(db, `users/${uid}/saved`))
  return keys(snap)
}

export async function toggleSaved(uid: string, postId: string, save: boolean): Promise<void> {
  const saved = ref(db, `users/${uid}/saved/${postId}`)
  if (save) await set(saved, { postId, at: serverTimestamp() })
  else await remove(saved)
}

export async function fetchSavedPosts(uid: string): Promise<Post[]> {
  const ids = await getSavedIds(uid)
  const posts = await Promise.all(ids.map((id) => getPost(id)))
  return posts.filter((post): post is Post => post !== null)
}

export async function fetchMyPosts(uid: string): Promise<Post[]> {
  const snap = await get(query(ref(db, `userPosts/${uid}`), limitToLast(50)))
  const posts = await Promise.all(rows(snap).map((row) => getPost(row.id)))
  return posts.filter((post): post is Post => post !== null)
}

/* -------------------------------------------------------------- reporting */

export async function reportContent(
  targetType: 'post' | 'comment',
  targetId: string,
  reason: string,
  reporterId: string
): Promise<void> {
  await push(ref(db, 'reports'), {
    targetType,
    targetId,
    reason,
    reporterId,
    createdAt: serverTimestamp(),
    resolved: false
  })
}

/* ------------------------------------------------------------------ notes */

export interface NotesQuery {
  department: string
  year: string
  semester?: number | null
}

export async function fetchNotes(filter: NotesQuery): Promise<Note[]> {
  const snap = await get(query(ref(db, 'notes'), orderByChild('department'), equalTo(filter.department)))
  return rows(snap)
    .map(({ id, value }) => toNote(id, value))
    .filter((note) => note.year === filter.year && (!filter.semester || note.semester === filter.semester))
}

export interface CreateNoteInput {
  title: string
  department: string
  year: string
  semester: number
  subject: string
  type: Note['type']
  fileUrl: string
  fileName: string
}

export async function createNote(input: CreateNoteInput, uploader: AppUser): Promise<void> {
  await push(ref(db, 'notes'), {
    ...input,
    uploadedBy: uploader.uid,
    uploadedByName: uploader.name,
    createdAt: serverTimestamp()
  })
}

/* -------------------------------------------------------- note requests */

export async function fetchNoteRequests(filter: NotesQuery): Promise<NoteRequest[]> {
  const snap = await get(
    query(ref(db, 'noteRequests'), orderByChild('department'), equalTo(filter.department))
  )
  return rows(snap)
    .map(({ id, value }) => toNoteRequest(id, value))
    .filter((r) => r.year === filter.year && (!filter.semester || r.semester === filter.semester))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
}

export interface CreateNoteRequestInput {
  department: string
  year: string
  semester: number
  subject: string
  note: string
}

export async function createNoteRequest(
  input: CreateNoteRequestInput,
  requester: AppUser
): Promise<void> {
  await push(ref(db, 'noteRequests'), {
    ...input,
    requesterId: requester.uid,
    requesterName: requester.name,
    filledBy: null,
    createdAt: serverTimestamp()
  })
}

export async function fulfilNoteRequest(id: string, uid: string): Promise<void> {
  await update(ref(db, `noteRequests/${id}`), { filledBy: uid })
}

/* ------------------------------------------------------------- notifications */

/** A student reads only their own alerts; Cloud Functions write them. */
export function subscribeNotifications(
  uid: string,
  cb: (alerts: AppNotification[]) => void
): Unsubscribe {
  const q = query(ref(db, `notifications/${uid}`), limitToLast(50))
  return onValue(
    q,
    (snap) => {
      const list = rows(snap)
        .map(({ id, value }) => toNotification(id, value))
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      cb(list)
    },
    (error) => console.error(error)
  )
}

export async function markNotificationRead(uid: string, id: string): Promise<void> {
  await update(ref(db, `notifications/${uid}/${id}`), { read: true })
}

export async function markAllNotificationsRead(uid: string, ids: string[]): Promise<void> {
  if (!ids.length) return
  const updates: Record<string, unknown> = {}
  ids.forEach((id) => {
    updates[`notifications/${uid}/${id}/read`] = true
  })
  await update(ref(db), updates)
}

/* ---------------------------------------------------------------- blocks */

export async function getBlockedIds(uid: string): Promise<string[]> {
  const snap = await get(ref(db, `blocks/${uid}`))
  return keys(snap)
}

export async function setBlocked(uid: string, otherUid: string, blocked: boolean): Promise<void> {
  await set(ref(db, `blocks/${uid}/${otherUid}`), blocked ? { at: serverTimestamp() } : null)
}

/* ------------------------------------------------------------- moderation */

export function subscribePendingPosts(cb: (posts: Post[]) => void): Unsubscribe {
  const pending = query(ref(db, 'posts'), orderByChild('status'), equalTo('pending'))
  return onValue(
    pending,
    (snap) => {
      const posts = rows(snap)
        .map(({ id, value }) => toPost(id, value))
        .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
      cb(posts)
    },
    (error) => console.error(error)
  )
}

export function subscribeReports(cb: (reports: Report[]) => void): Unsubscribe {
  const open = query(ref(db, 'reports'), orderByChild('resolved'), equalTo(false))
  return onValue(
    open,
    (snap) => {
      const reports = rows(snap)
        .map(({ id, value }) => toReport(id, value))
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      cb(reports)
    },
    (error) => console.error(error)
  )
}

export async function resolveReport(id: string): Promise<void> {
  await update(ref(db, `reports/${id}`), { resolved: true })
}

export async function setUserBlocked(uid: string, blocked: boolean): Promise<void> {
  await update(ref(db, `users/${uid}`), { blocked })
}

/* ---------------------------------------------------------- public events */

/**
 * Campus events shown on the landing page before login.
 * Read from `public/events`, which is written by moderators or the server only.
 */
export async function fetchPublicEvents(): Promise<PublicEvent[]> {
  try {
    const snap = await get(ref(db, 'public/events'))
    return rows(snap)
      .map(({ id, value }) => ({
        id,
        title: String(value.title ?? ''),
        date: typeof value.date === 'number' ? value.date : null,
        venue: typeof value.venue === 'string' ? value.venue : null
      }))
      .sort((a, b) => (a.date ?? 0) - (b.date ?? 0))
  } catch {
    return []
  }
}

/* ----------------------------------------------------------------- search */

/** Recent approved posts, for the Search screen. Kept small on purpose. */
export async function fetchSearchPosts(limit = 200): Promise<Post[]> {
  const snap = await get(ref(db, 'feed'))
  return rows(snap)
    .map(({ id, value }) => toPost(id, value))
    .filter((post) => post.status === 'approved')
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    .slice(0, limit)
}

/** All notes. Readable by any verified student; used for title search. */
export async function fetchAllNotes(limit = 200): Promise<Note[]> {
  const snap = await get(query(ref(db, 'notes'), limitToLast(limit)))
  return rows(snap).map(({ id, value }) => toNote(id, value))
}

/* ------------------------------------------------------------- delete data */

/** Removes the profile and its saved / going lists. Auth deletion is separate. */
export async function deleteUserData(uid: string): Promise<void> {
  await remove(ref(db, `users/${uid}`))
}

/** The interest Kattas offered during onboarding. */
export const ONBOARDING_KATTAS = INTEREST_KATTAS
