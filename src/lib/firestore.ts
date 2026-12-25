// Realtime Database access for profiles, posts, notes, and reports.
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
import { db, isModeratorEmail } from '../firebase'
import { DEPARTMENTS } from '../data/constants'
import type { AppUser, Audience, Note, Post, PostStatus, Report } from '../data/types'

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
    eventDate: time(value.eventDate),
    lastDate: time(value.lastDate),
    link: typeof value.link === 'string' ? value.link : null,
    audience: toAudience(value.audience),
    organiserId: String(value.organiserId ?? ''),
    organiserName: String(value.organiserName ?? ''),
    organiserVerified: value.organiserVerified === true,
    status: (value.status as PostStatus) ?? 'pending',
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
  const shouldBeMod = isModeratorEmail(input.email)
  if (existing) {
    if (shouldBeMod && !existing.isModerator) {
      await updateUserProfile(uid, { isModerator: true })
      return { user: { ...existing, isModerator: true }, created: false }
    }
    return { user: existing, created: false }
  }

  const data = {
    name: input.name ?? '',
    email: input.email.toLowerCase(),
    department: input.department ?? '',
    year: input.year ?? '',
    skills: [] as string[],
    photoURL: null,
    isModerator: shouldBeMod,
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

/* ------------------------------------------------------------------- feed */

/** Feed targeting tokens stored on each post. */
export function buildFeedKeys(audience: Audience): string[] {
  if (audience.all) return ['all']
  const keys: string[] = []
  audience.departments.forEach((department) => keys.push(`dept:${department}`))
  audience.years.forEach((year) => keys.push(`year:${year}`))
  return keys.length ? keys : ['all']
}

export function viewerKeys(department: string, year: string): string[] {
  return ['all', `dept:${department}`, `year:${year}`]
}

function matchesViewer(post: Post, feedKeys: string[], viewer: { department: string; year: string }): boolean {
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
}

/** Posts from new accounts wait for approval; moderators publish at once. */
export async function createPost(input: CreatePostInput, author: AppUser): Promise<string> {
  const id = push(ref(db, 'posts')).key
  if (!id) throw new Error('Could not create a post id.')
  const status: PostStatus = author.isModerator ? 'approved' : 'pending'
  const payload = {
    title: input.title.trim(),
    body: input.body.trim(),
    type: input.type,
    posterUrl: input.posterUrl,
    eventDate: input.eventDate ? input.eventDate.getTime() : null,
    lastDate: input.lastDate ? input.lastDate.getTime() : null,
    link: input.link?.trim() || null,
    audience: input.audience,
    feedKeys: buildFeedKeys(input.audience),
    organiserId: author.uid,
    organiserName: author.name,
    organiserVerified: true,
    status,
    createdAt: serverTimestamp()
  }
  const updates: Record<string, unknown> = {
    [`posts/${id}`]: payload,
    [`userPosts/${author.uid}/${id}`]: true
  }
  if (status === 'approved') updates[`feed/${id}`] = payload
  await update(ref(db), updates)
  return id
}

export async function setPostStatus(id: string, status: PostStatus): Promise<void> {
  const snap = await get(ref(db, `posts/${id}`))
  if (!snap.exists()) return
  const { going: _going, ...rest } = snap.val() as Row & { going?: unknown }
  const value: Row = { ...rest, status }
  await update(ref(db), {
    [`posts/${id}/status`]: status,
    [`feed/${id}`]: status === 'approved' ? value : null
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
  return rows(snap).map((row) => row.id)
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

/* ------------------------------------------------------------- delete data */

/** Removes the profile and its saved / going lists. Auth deletion is separate. */
export async function deleteUserData(uid: string): Promise<void> {
  await remove(ref(db, `users/${uid}`))
}
