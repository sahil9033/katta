import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
  type Unsubscribe
} from 'firebase/firestore'
import { auth, db } from '../firebase'
import type {
  AppNotification,
  Chat,
  ChatMessage,
  Friendship,
  Post,
  PostAudience,
  PostStatus,
  PostType,
  Reply,
  Report,
  Team,
  TeamKind,
  TeamRequest,
  TeamSeat,
  UserProfile
} from '../data/types'

const PAGE_SIZE = 15

function toMs(val: unknown): number {
  if (typeof val === 'number') return val
  if (val && typeof val === 'object' && 'toMillis' in val) {
    return (val as Timestamp).toMillis()
  }
  return Date.now()
}

function toUser(uid: string, d: DocumentData): UserProfile {
  return {
    uid,
    name: String(d.name ?? ''),
    dept: String(d.dept ?? ''),
    year: String(d.year ?? ''),
    skills: Array.isArray(d.skills) ? d.skills.map(String) : [],
    openToTeam: d.openToTeam === true,
    photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : null,
    requestPolicy: (d.requestPolicy as UserProfile['requestPolicy']) ?? 'anyone',
    lastPostAt: d.lastPostAt ? toMs(d.lastPostAt) : null,
    onboardingComplete: d.onboardingComplete === true,
    createdAt: d.createdAt ? toMs(d.createdAt) : null
  }
}

function toPost(id: string, d: DocumentData): Post {
  return {
    id,
    type: (d.type as PostType) ?? 'post',
    audience: (d.audience as PostAudience) ?? 'campus',
    authorUid: String(d.authorUid ?? ''),
    authorName: String(d.authorName ?? ''),
    authorDept: String(d.authorDept ?? ''),
    authorPhotoUrl: typeof d.authorPhotoUrl === 'string' ? d.authorPhotoUrl : null,
    title: typeof d.title === 'string' ? d.title : null,
    text: String(d.text ?? ''),
    subject: typeof d.subject === 'string' ? d.subject : null,
    semester: typeof d.semester === 'number' ? d.semester : null,
    imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : null,
    link: typeof d.link === 'string' ? d.link : null,
    eventDate: typeof d.eventDate === 'number' ? d.eventDate : null,
    lastDate: typeof d.lastDate === 'number' ? d.lastDate : null,
    teamId: typeof d.teamId === 'string' ? d.teamId : null,
    acceptedReplyId: typeof d.acceptedReplyId === 'string' ? d.acceptedReplyId : null,
    likeCount: typeof d.likeCount === 'number' ? d.likeCount : 0,
    replyCount: typeof d.replyCount === 'number' ? d.replyCount : 0,
    reportCount: typeof d.reportCount === 'number' ? d.reportCount : 0,
    status: (d.status as PostStatus) ?? 'live',
    createdAt: toMs(d.createdAt)
  }
}

function toTeam(id: string, d: DocumentData): Team {
  const seats: TeamSeat[] = Array.isArray(d.seats)
    ? d.seats.map((s: DocumentData) => ({
        role: String(s?.role ?? 'Anyone'),
        uid: typeof s?.uid === 'string' ? s.uid : null,
        name: typeof s?.name === 'string' ? s.name : null,
        dept: typeof s?.dept === 'string' ? s.dept : null
      }))
    : []
  return {
    id,
    title: String(d.title ?? ''),
    kind: (d.kind as TeamKind) ?? 'event',
    eventName: typeof d.eventName === 'string' ? d.eventName : null,
    eventPostId: typeof d.eventPostId === 'string' ? d.eventPostId : null,
    ownerUid: String(d.ownerUid ?? ''),
    ownerName: String(d.ownerName ?? ''),
    ownerDept: String(d.ownerDept ?? ''),
    ownerYear: String(d.ownerYear ?? ''),
    seats,
    memberUids: Array.isArray(d.memberUids) ? d.memberUids.map(String) : [],
    memberDepts: Array.isArray(d.memberDepts) ? d.memberDepts.map(String) : [],
    skills: Array.isArray(d.skills) ? d.skills.map(String) : [],
    openCount: typeof d.openCount === 'number' ? d.openCount : seats.filter((s) => !s.uid).length,
    note: String(d.note ?? ''),
    rule: typeof d.rule === 'string' ? d.rule : null,
    lastDate: typeof d.lastDate === 'number' ? d.lastDate : Date.now() + 86_400_000 * 7,
    status: d.status === 'closed' ? 'closed' : 'open',
    chatId: typeof d.chatId === 'string' ? d.chatId : null,
    createdAt: toMs(d.createdAt)
  }
}

function toChat(id: string, d: DocumentData): Chat {
  const type: Chat['type'] =
    d.type === 'team' || d.type === 'campus' || d.type === 'dept' ? d.type : 'dm'
  return {
    id,
    type,
    title: typeof d.title === 'string' ? d.title : null,
    teamId: typeof d.teamId === 'string' ? d.teamId : null,
    memberUids: Array.isArray(d.memberUids) ? d.memberUids.map(String) : [],
    memberNames: (d.memberNames as Record<string, string>) ?? {},
    memberDepts: (d.memberDepts as Record<string, string>) ?? {},
    lastMessage: String(d.lastMessage ?? ''),
    lastAt: toMs(d.lastAt),
    unread: (d.unread as Record<string, number>) ?? {}
  }
}

/* ------------------------------------------------------------------- users */

const userPhotoCache = new Map<string, string | null>()

export async function getCachedUserPhoto(uid: string): Promise<string | null> {
  if (!uid) return null
  if (userPhotoCache.has(uid)) return userPhotoCache.get(uid) ?? null
  const u = await getUserProfile(uid)
  const photo = u?.photoUrl ?? null
  userPhotoCache.set(uid, photo)
  return photo
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, 'users', uid))
  return snap.exists() ? toUser(uid, snap.data()) : null
}

export function subscribeUserProfile(uid: string, cb: (u: UserProfile | null) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => cb(snap.exists() ? toUser(uid, snap.data()) : null),
    (err) => console.error('[Katta] Profile subscription error:', err)
  )
}

export async function isModeratorUser(uid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'moderators', uid))
  return snap.exists()
}

export async function ensureUserProfile(
  uid: string,
  email: string
): Promise<{ user: UserProfile; created: boolean }> {
  const existing = await getUserProfile(uid)
  if (existing) return { user: existing, created: false }

  const now = Date.now()
  const publicDoc: Omit<UserProfile, 'uid'> = {
    name: '',
    dept: '',
    year: '',
    skills: [],
    openToTeam: false,
    photoUrl: null,
    requestPolicy: 'anyone',
    lastPostAt: null,
    onboardingComplete: false,
    createdAt: now
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), publicDoc)
  batch.set(doc(db, 'private', uid), { email: email.trim().toLowerCase() })
  await batch.commit()

  return { user: { uid, ...publicDoc }, created: true }
}

export async function updateUserProfile(uid: string, patch: Partial<UserProfile>): Promise<void> {
  const { uid: _uid, createdAt: _createdAt, ...rest } = patch
  const clean = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined))
  if (Object.keys(clean).length === 0) return
  await updateDoc(doc(db, 'users', uid), clean)
}

export async function listUsers(dept?: string): Promise<UserProfile[]> {
  const col = collection(db, 'users')
  const q = dept
    ? query(col, where('dept', '==', dept), where('onboardingComplete', '==', true), limit(60))
    : query(col, where('onboardingComplete', '==', true), limit(80))
  const snap = await getDocs(q)
  return snap.docs.map((d) => toUser(d.id, d.data()))
}

export async function listOpenToTeamUsers(): Promise<UserProfile[]> {
  const q = query(
    collection(db, 'users'),
    where('openToTeam', '==', true),
    where('onboardingComplete', '==', true),
    limit(60)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => toUser(d.id, d.data()))
}

export async function getBlockedIds(uid: string): Promise<string[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'blocked'))
  return snap.docs.map((d) => d.id)
}

export async function blockUser(uid: string, otherUid: string): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'blocked', otherUid), { at: Date.now() })
}

export async function unblockUser(uid: string, otherUid: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'blocked', otherUid))
}

export async function deleteUserAccountData(uid: string): Promise<void> {
  const batch = writeBatch(db)
  const myPosts = await getDocs(query(collection(db, 'posts'), where('authorUid', '==', uid)))
  myPosts.forEach((d) => batch.delete(d.ref))

  const myFriends = await getDocs(
    query(collection(db, 'friendships'), where('uids', 'array-contains', uid))
  )
  myFriends.forEach((d) => batch.delete(d.ref))

  batch.delete(doc(db, 'private', uid))
  batch.delete(doc(db, 'users', uid))
  await batch.commit()
}

/* ------------------------------------------------------------------- posts */

export interface FeedPage {
  posts: Post[]
  cursor: QueryDocumentSnapshot<DocumentData> | null
  hasMore: boolean
}

export async function fetchFeedPage(
  deptTab: string | null,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<FeedPage> {
  const base = collection(db, 'posts')
  const constraints = deptTab
    ? [
        where('status', '==', 'live'),
        where('authorDept', '==', deptTab),
        orderBy('createdAt', 'desc'),
        limit(PAGE_SIZE)
      ]
    : [
        where('status', '==', 'live'),
        where('audience', '==', 'campus'),
        orderBy('createdAt', 'desc'),
        limit(PAGE_SIZE)
      ]

  const q = cursor ? query(base, ...constraints, startAfter(cursor)) : query(base, ...constraints)
  const snap = await getDocs(q)
  const posts = snap.docs.map((d) => toPost(d.id, d.data()))
  const last = snap.docs[snap.docs.length - 1] ?? null
  return {
    posts,
    cursor: last,
    hasMore: snap.docs.length === PAGE_SIZE
  }
}

export async function fetchThisWeek(deptTab: string | null): Promise<Post[]> {
  const now = Date.now() - 86_400_000
  const base = collection(db, 'posts')
  const q = deptTab
    ? query(
        base,
        where('status', '==', 'live'),
        where('authorDept', '==', deptTab),
        orderBy('createdAt', 'desc'),
        limit(30)
      )
    : query(
        base,
        where('status', '==', 'live'),
        where('audience', '==', 'campus'),
        orderBy('createdAt', 'desc'),
        limit(30)
      )
  const snap = await getDocs(q)
  const candidates = snap.docs
    .map((d) => toPost(d.id, d.data()))
    .filter((p) => (p.lastDate ?? p.eventDate ?? 0) >= now)
    .sort((a, b) => (a.lastDate ?? a.eventDate ?? 0) - (b.lastDate ?? b.eventDate ?? 0))
  return candidates.slice(0, 3)
}

export async function fetchKattaNotes(dept: string, semester?: number | null): Promise<Post[]> {
  const q = query(
    collection(db, 'posts'),
    where('status', '==', 'live'),
    where('authorDept', '==', dept),
    orderBy('createdAt', 'desc'),
    limit(50)
  )
  const snap = await getDocs(q)
  return snap.docs
    .map((d) => toPost(d.id, d.data()))
    .filter((p) => p.type === 'notes' && (!semester || p.semester === semester))
}

export async function fetchUserPosts(uid: string): Promise<Post[]> {
  const q = query(
    collection(db, 'posts'),
    where('authorUid', '==', uid),
    limit(50)
  )
  const snap = await getDocs(q)
  return snap.docs
    .map((d) => toPost(d.id, d.data()))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30)
}

export async function fetchPostById(id: string): Promise<Post | null> {
  const snap = await getDoc(doc(db, 'posts', id))
  return snap.exists() ? toPost(snap.id, snap.data()) : null
}

export interface CreatePostInput {
  type: PostType
  audience: PostAudience
  title?: string | null
  text: string
  subject?: string | null
  semester?: number | null
  imageUrl?: string | null
  link?: string | null
  eventDate?: number | null
  lastDate?: number | null
  teamId?: string | null
}

async function assertCanPublishPost(author: UserProfile): Promise<void> {
  const user = auth.currentUser
  if (!user || user.uid !== author.uid) {
    throw new Error('Your session has expired. Sign in again before posting.')
  }
  const token = await user.getIdTokenResult(true)
  if (token.claims.email_verified !== true || !String(token.claims.email ?? '').endsWith('@pvppcoe.ac.in')) {
    throw new Error('Verify your @pvppcoe.ac.in email before posting, then refresh your verification status.')
  }
  const profileSnap = await getDoc(doc(db, 'users', author.uid))
  if (!profileSnap.exists()) {
    throw new Error('Complete your student profile before posting.')
  }
  const currentProfile = profileSnap.data()
  if (currentProfile.mutedUntil != null && toMs(currentProfile.mutedUntil) > Date.now()) {
    throw new Error('Posting is temporarily restricted by a moderator. Try again after your mute expires.')
  }
  if (currentProfile.lastPostAt != null) {
    const remaining = Math.ceil((60000 - (Date.now() - toMs(currentProfile.lastPostAt))) / 1000)
    if (remaining > 0) throw new Error(`Please wait ${remaining} seconds before publishing another post.`)
  }
}

export async function createPost(
  input: CreatePostInput,
  author: UserProfile,
  isMod: boolean
): Promise<string> {
  await assertCanPublishPost(author)
  const postRef = doc(collection(db, 'posts'))
  const status: PostStatus = input.type === 'event' && !isMod ? 'pending' : 'live'
  const now = Date.now()
  const payload = {
    type: input.type,
    audience: input.audience,
    authorUid: author.uid,
    authorName: author.name,
    authorDept: author.dept,
    authorPhotoUrl: author.photoUrl ?? null,
    title: input.title?.trim() || null,
    text: input.text.trim(),
    subject: input.subject?.trim() || null,
    semester: input.semester ?? null,
    imageUrl: input.imageUrl ?? null,
    link: input.link?.trim() || null,
    eventDate: input.eventDate ?? null,
    lastDate: input.lastDate ?? null,
    teamId: input.teamId ?? null,
    acceptedReplyId: null,
    likeCount: 0,
    replyCount: 0,
    reportCount: 0,
    status,
    createdAt: now
  }

  const batch = writeBatch(db)
  batch.set(postRef, payload)
  batch.update(doc(db, 'users', author.uid), { lastPostAt: serverTimestamp() })
  try {
    await batch.commit()
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') {
      throw new Error('Firestore denied this post. Wait one minute after your last post and try again. If it still fails, the administrator must check the deployed Firestore rules for this Firebase project.')
    }
    throw error
  }
  return postRef.id
}

export async function deletePost(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', postId))
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') {
      throw new Error('Only the post author or a moderator can delete this post.')
    }
    throw error
  }
}

export async function togglePostLike(postId: string, uid: string): Promise<boolean> {
  const likeRef = doc(db, 'posts', postId, 'likes', uid)
  const postRef = doc(db, 'posts', postId)
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(likeRef)
    if (snap.exists()) {
      tx.delete(likeRef)
      tx.update(postRef, { likeCount: increment(-1) })
      return false
    }
    tx.set(likeRef, { at: Date.now() })
    tx.update(postRef, { likeCount: increment(1) })
    return true
  })
}

export async function isPostLiked(postId: string, uid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid))
  return snap.exists()
}

export async function getSavedPostIds(uid: string): Promise<string[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'saved'))
  return snap.docs.map((d) => d.id)
}

export async function toggleSavedPost(uid: string, postId: string, save: boolean): Promise<void> {
  const ref = doc(db, 'users', uid, 'saved', postId)
  if (save) await setDoc(ref, { at: Date.now() })
  else await deleteDoc(ref)
}

export async function fetchSavedPosts(uid: string): Promise<Post[]> {
  const ids = await getSavedPostIds(uid)
  const results = await Promise.all(ids.map((id) => fetchPostById(id)))
  return results.filter((p): p is Post => p !== null)
}

export function subscribeReplies(postId: string, cb: (replies: Reply[]) => void): Unsubscribe {
  const q = query(collection(db, 'posts', postId, 'replies'), orderBy('createdAt', 'asc'))
  return onSnapshot(q, (snap) => {
    cb(
      snap.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? ''),
          authorDept: String(data.authorDept ?? ''),
          text: String(data.text ?? ''),
          createdAt: toMs(data.createdAt)
        }
      })
    )
  })
}

export async function addReply(
  postId: string,
  author: UserProfile,
  text: string
): Promise<string> {
  const replyRef = doc(collection(db, 'posts', postId, 'replies'))
  const batch = writeBatch(db)
  batch.set(replyRef, {
    authorUid: author.uid,
    authorName: author.name,
    authorDept: author.dept,
    authorPhotoUrl: author.photoUrl ?? null,
    text: text.trim(),
    createdAt: Date.now()
  })
  batch.update(doc(db, 'posts', postId), { replyCount: increment(1) })
  await batch.commit()
  return replyRef.id
}

export async function markAcceptedReply(postId: string, replyId: string | null): Promise<void> {
  await updateDoc(doc(db, 'posts', postId), { acceptedReplyId: replyId })
}

/* ------------------------------------------------------------------- teams */

export interface CreateTeamInput {
  title: string
  kind: TeamKind
  eventName?: string | null
  eventPostId?: string | null
  seats: TeamSeat[]
  skills: string[]
  note: string
  rule?: string | null
  lastDate: number
}

export async function createTeam(
  input: CreateTeamInput,
  owner: UserProfile,
  audience: PostAudience = 'campus'
): Promise<string> {
  await assertCanPublishPost(owner)
  const teamRef = doc(collection(db, 'teams'))
  const chatRef = doc(collection(db, 'chats'))
  const postRef = doc(collection(db, 'posts'))
  const now = Date.now()

  const seats: TeamSeat[] = input.seats.map((s, idx) =>
    idx === 0
      ? { role: s.role || 'Lead', uid: owner.uid, name: owner.name, dept: owner.dept }
      : { role: s.role || 'Anyone', uid: null, name: null, dept: null }
  )
  const openCount = seats.filter((s) => !s.uid).length

  const batch = writeBatch(db)
  batch.set(teamRef, {
    title: input.title.trim(),
    kind: input.kind,
    eventName: input.eventName?.trim() || null,
    eventPostId: input.eventPostId ?? null,
    ownerUid: owner.uid,
    ownerName: owner.name,
    ownerDept: owner.dept,
    ownerYear: owner.year,
    seats,
    memberUids: [owner.uid],
    memberDepts: [owner.dept],
    skills: input.skills,
    openCount,
    note: input.note.trim(),
    rule: input.rule?.trim() || null,
    lastDate: input.lastDate,
    status: openCount > 0 ? 'open' : 'closed',
    chatId: chatRef.id,
    createdAt: now
  })

  batch.set(chatRef, {
    type: 'team',
    title: input.title.trim(),
    teamId: teamRef.id,
    memberUids: [owner.uid],
    memberNames: { [owner.uid]: owner.name },
    memberDepts: { [owner.uid]: owner.dept },
    lastMessage: `${owner.name} started the team`,
    lastAt: now,
    unread: { [owner.uid]: 0 }
  })

  batch.set(postRef, {
    type: 'team',
    audience,
    authorUid: owner.uid,
    authorName: owner.name,
    authorDept: owner.dept,
    title: input.title.trim(),
    text: input.note.trim(),
    teamId: teamRef.id,
    lastDate: input.lastDate,
    likeCount: 0,
    replyCount: 0,
    reportCount: 0,
    status: 'live',
    createdAt: now
  })
  batch.update(doc(db, 'users', owner.uid), { lastPostAt: serverTimestamp() })

  try {
    await batch.commit()
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') {
      throw new Error('Firestore denied this team post. Wait one minute after your last post and try again.')
    }
    throw error
  }
  return teamRef.id

  batch.update(doc(db, 'users', owner.uid), { lastPostAt: now })
  try {
    await batch.commit()
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') {
      throw new Error('Firestore denied this team post. Wait one minute after your last post and try again.')
    }
    throw error
  }
  return teamRef.id
}

export async function fetchOpenTeams(): Promise<Team[]> {
  const q = query(
    collection(db, 'teams'),
    where('status', '==', 'open'),
    orderBy('openCount', 'desc'),
    orderBy('createdAt', 'desc'),
    limit(40)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => toTeam(d.id, d.data()))
}

export async function fetchMyTeams(uid: string): Promise<Team[]> {
  const q = query(
    collection(db, 'teams'),
    where('memberUids', 'array-contains', uid),
    limit(30)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => toTeam(d.id, d.data()))
}

export async function fetchTeamById(teamId: string): Promise<Team | null> {
  const snap = await getDoc(doc(db, 'teams', teamId))
  return snap.exists() ? toTeam(snap.id, snap.data()) : null
}

export async function fetchLiveEvents(): Promise<Post[]> {
  const q = query(
    collection(db, 'posts'),
    where('status', '==', 'live'),
    where('type', '==', 'event'),
    orderBy('createdAt', 'desc'),
    limit(30)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => toPost(d.id, d.data()))
}

export async function requestTeamSeat(
  teamId: string,
  seatIndex: number,
  user: UserProfile,
  note: string
): Promise<void> {
  const userRef = doc(db, 'users', user.uid)
  const reqRef = doc(db, 'teams', teamId, 'requests', user.uid)
  await runTransaction(db, async (tx) => {
    const userSnap = await tx.get(userRef)
    const pending: string[] = Array.isArray(userSnap.data()?.pendingTeamRequests)
      ? userSnap.data()!.pendingTeamRequests.map(String)
      : []
    if (!pending.includes(teamId) && pending.length >= 5) {
      throw new Error('You can have at most 5 pending team requests at once.')
    }
    const nextPending = pending.includes(teamId) ? pending : [...pending, teamId]
    tx.set(reqRef, {
      uid: user.uid,
      name: user.name,
      dept: user.dept,
      year: user.year,
      seatIndex,
      note: note.trim(),
      status: 'pending',
      createdAt: Date.now()
    })
    tx.update(userRef, { pendingTeamRequests: nextPending })
  })
}

export async function fetchTeamRequests(teamId: string): Promise<TeamRequest[]> {
  const snap = await getDocs(collection(db, 'teams', teamId, 'requests'))
  return snap.docs
    .map((d) => {
      const data = d.data()
      return {
        uid: d.id,
        name: String(data.name ?? ''),
        dept: String(data.dept ?? ''),
        year: String(data.year ?? ''),
        seatIndex: Number(data.seatIndex ?? 0),
        note: String(data.note ?? ''),
        status: (data.status as TeamRequest['status']) ?? 'pending',
        createdAt: toMs(data.createdAt)
      }
    })
    .filter((r) => r.status === 'pending')
}

export async function decideTeamRequest(
  team: Team,
  req: TeamRequest,
  accept: boolean
): Promise<void> {
  const reqRef = doc(db, 'teams', team.id, 'requests', req.uid)
  const teamRef = doc(db, 'teams', team.id)

  if (!accept) {
    await updateDoc(reqRef, { status: 'declined' })
    return
  }

  await runTransaction(db, async (tx) => {
    const teamSnap = await tx.get(teamRef)
    if (!teamSnap.exists()) throw new Error('Team not found.')
    const live = toTeam(teamSnap.id, teamSnap.data())
    if (live.memberUids.includes(req.uid)) {
      throw new Error('This student is already a member of the team.')
    }
    const nextSeats = live.seats.map((s) => ({ ...s }))
    const targetIdx =
      nextSeats[req.seatIndex] && !nextSeats[req.seatIndex].uid
        ? req.seatIndex
        : nextSeats.findIndex((s) => !s.uid)
    if (targetIdx === -1) throw new Error('All seats are already filled.')
    nextSeats[targetIdx] = {
      ...nextSeats[targetIdx],
      uid: req.uid,
      name: req.name,
      dept: req.dept
    }
    const openCount = nextSeats.filter((s) => !s.uid).length

    tx.update(reqRef, { status: 'accepted' })
    tx.update(teamRef, {
      seats: nextSeats,
      memberUids: arrayUnion(req.uid),
      memberDepts: arrayUnion(req.dept),
      openCount,
      status: openCount > 0 ? 'open' : 'closed'
    })
    if (live.chatId) {
      tx.update(doc(db, 'chats', live.chatId), {
        memberUids: arrayUnion(req.uid),
        [`memberNames.${req.uid}`]: req.name,
        [`memberDepts.${req.uid}`]: req.dept,
        lastMessage: `${req.name} joined the team`,
        lastAt: Date.now(),
        [`unread.${req.uid}`]: 0
      })
    }
  })
}

/* ------------------------------------------------------------- friendships */

export function pairId(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`
}

export async function sendFriendRequest(
  me: UserProfile,
  other: UserProfile,
  note?: string
): Promise<void> {
  const id = pairId(me.uid, other.uid)
  const uids: [string, string] = me.uid < other.uid ? [me.uid, other.uid] : [other.uid, me.uid]
  await setDoc(doc(db, 'friendships', id), {
    uids,
    status: 'pending',
    requestedBy: me.uid,
    note: note?.trim() || null,
    names: { [me.uid]: me.name, [other.uid]: other.name },
    depts: { [me.uid]: me.dept, [other.uid]: other.dept },
    updatedAt: Date.now()
  })
}

export async function respondFriendRequest(
  id: string,
  accept: boolean,
  me: UserProfile,
  otherUid: string,
  otherName: string,
  otherDept: string
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'friendships', id), {
    status: accept ? 'accepted' : 'declined',
    updatedAt: Date.now()
  })

  if (accept) {
    const dmId = `dm_${id}`
    const chatRef = doc(db, 'chats', dmId)
    batch.set(
      chatRef,
      {
        type: 'dm',
        title: null,
        teamId: null,
        memberUids: me.uid < otherUid ? [me.uid, otherUid] : [otherUid, me.uid],
        memberNames: { [me.uid]: me.name, [otherUid]: otherName },
        memberDepts: { [me.uid]: me.dept, [otherUid]: otherDept },
        lastMessage: 'You are now friends',
        lastAt: Date.now(),
        unread: { [me.uid]: 0, [otherUid]: 0 }
      },
      { merge: true }
    )
  }
  await batch.commit()
}

export async function removeFriendship(id: string): Promise<void> {
  await deleteDoc(doc(db, 'friendships', id))
}

export function subscribeFriendships(uid: string, cb: (list: Friendship[]) => void): Unsubscribe {
  const q = query(collection(db, 'friendships'), where('uids', 'array-contains', uid))
  return onSnapshot(q, (snap) => {
    cb(
      snap.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          uids: (data.uids as [string, string]) ?? [uid, uid],
          status: (data.status as Friendship['status']) ?? 'pending',
          requestedBy: String(data.requestedBy ?? ''),
          note: typeof data.note === 'string' ? data.note : null,
          names: (data.names as Record<string, string>) ?? {},
          depts: (data.depts as Record<string, string>) ?? {},
          updatedAt: toMs(data.updatedAt)
        }
      })
    )
  })
}

/* ------------------------------------------------------------------- chats */

export function subscribeChats(uid: string, cb: (chats: Chat[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'chats'),
    where('memberUids', 'array-contains', uid),
    orderBy('lastAt', 'desc')
  )
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => toChat(d.id, d.data())))
  })
}

export function subscribeChatMessages(
  chatId: string,
  cb: (msgs: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('at', 'asc'),
    limit(100)
  )
  return onSnapshot(q, (snap) => {
    cb(
      snap.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          from: String(data.from ?? ''),
          fromName: String(data.fromName ?? ''),
          text: String(data.text ?? ''),
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : null,
          replyToId: typeof data.replyToId === 'string' ? data.replyToId : null,
          replyToText: typeof data.replyToText === 'string' ? data.replyToText : null,
          at: toMs(data.at)
        }
      })
    )
  })
}

export async function ensurePublicRoom(
  roomId: string,
  type: 'campus' | 'dept',
  title: string
): Promise<Chat> {
  const chatRef = doc(db, 'chats', roomId)
  const snap = await getDoc(chatRef)
  if (snap.exists()) return toChat(snap.id, snap.data())
  const now = Date.now()
  const payload = {
    type,
    title,
    teamId: null,
    memberUids: [],
    memberNames: {},
    memberDepts: {},
    lastMessage: `Welcome to ${title}`,
    lastAt: now,
    unread: {}
  }
  await setDoc(chatRef, payload, { merge: true })
  return toChat(roomId, payload)
}

export async function sendChatMessage(
  chat: Chat,
  sender: UserProfile,
  text: string,
  opts?: { imageUrl?: string | null; replyToId?: string | null; replyToText?: string | null }
): Promise<void> {
  const now = Date.now()
  const msgRef = doc(collection(db, 'chats', chat.id, 'messages'))
  const unreadUpdates: Record<string, unknown> = {}
  if (chat.type === 'dm' || chat.type === 'team') {
    chat.memberUids.forEach((uid) => {
      if (uid !== sender.uid) unreadUpdates[`unread.${uid}`] = increment(1)
    })
  }

  const batch = writeBatch(db)
  batch.set(msgRef, {
    from: sender.uid,
    fromName: sender.name,
    text: text.trim(),
    imageUrl: opts?.imageUrl ?? null,
    replyToId: opts?.replyToId ?? null,
    replyToText: opts?.replyToText ?? null,
    at: now
  })
  batch.set(
    doc(db, 'chats', chat.id),
    {
      lastMessage: text.trim() || 'Sent an image',
      lastAt: now,
      ...unreadUpdates
    },
    { merge: true }
  )
  await batch.commit()
}

export async function markChatRead(chatId: string, uid: string): Promise<void> {
  await updateDoc(doc(db, 'chats', chatId), { [`unread.${uid}`]: 0 })
}

/* ----------------------------------------------------- reports & moderation */

export async function submitReport(
  targetId: string,
  targetPath: string,
  targetType: Report['targetType'],
  reporterUid: string,
  reason: string,
  snapshot?: unknown
): Promise<void> {
  const reportId = `${targetId}_${reporterUid}`
  const reportRef = doc(db, 'reports', reportId)
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(reportRef)
    if (existing.exists()) throw new Error('You have already reported this item.')
    if (targetType === 'post') {
      const postRef = doc(db, 'posts', targetId)
      const postSnap = await tx.get(postRef)
      if (postSnap.exists()) {
        const nextCount = Number(postSnap.data().reportCount ?? 0) + 1
        tx.update(postRef, {
          reportCount: nextCount,
          ...(nextCount >= 3 ? { status: 'hidden' } : {})
        })
      }
    }
    tx.set(reportRef, {
      targetId,
      targetPath,
      targetType,
      reporterUid,
      reason,
      snapshot: snapshot ?? null,
      resolved: false,
      createdAt: Date.now()
    })
  })
}

export async function fetchModerationItems(): Promise<{
  pendingEvents: Post[]
  flaggedPosts: Post[]
  openReports: Report[]
}> {
  const [pendingSnap, hiddenSnap, reportsSnap] = await Promise.all([
    getDocs(query(collection(db, 'posts'), where('status', '==', 'pending'), limit(40))),
    getDocs(query(collection(db, 'posts'), where('status', '==', 'hidden'), limit(40))),
    getDocs(query(collection(db, 'reports'), where('resolved', '==', false), limit(50)))
  ])

  return {
    pendingEvents: pendingSnap.docs.map((d) => toPost(d.id, d.data())),
    flaggedPosts: hiddenSnap.docs.map((d) => toPost(d.id, d.data())),
    openReports: reportsSnap.docs.map((d) => {
      const data = d.data()
      return {
        id: d.id,
        targetPath: String(data.targetPath ?? ''),
        targetType: (data.targetType as Report['targetType']) ?? 'post',
        reporterUid: String(data.reporterUid ?? ''),
        reason: String(data.reason ?? ''),
        snapshot: data.snapshot ?? null,
        resolved: data.resolved === true,
        createdAt: toMs(data.createdAt)
      }
    })
  }
}

export async function moderatePost(postId: string, status: PostStatus): Promise<void> {
  await updateDoc(doc(db, 'posts', postId), { status })
}

export async function resolveReport(reportId: string): Promise<void> {
  await updateDoc(doc(db, 'reports', reportId), { resolved: true })
}

/* ------------------------------------------------------------- notifications */

export async function fetchNotifications(uid: string, count = 10): Promise<AppNotification[]> {
  const snap = await getDocs(
    query(
      collection(db, 'users', uid, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(count)
    )
  )
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      uid,
      kind: (data.kind as AppNotification['kind']) ?? 'reply',
      title: String(data.title ?? ''),
      body: String(data.body ?? ''),
      href: String(data.href ?? '/'),
      read: data.read === true,
      fromUid: typeof data.fromUid === 'string' ? data.fromUid : undefined,
      createdAt: toMs(data.createdAt)
    }
  })
}

export async function markNotificationsRead(uid: string, ids: string[]): Promise<void> {
  if (!ids.length) return
  const batch = writeBatch(db)
  ids.forEach((id) => batch.update(doc(db, 'users', uid, 'notifications', id), { read: true }))
  await batch.commit()
}
