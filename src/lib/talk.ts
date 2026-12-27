import {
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
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore'
import { db } from '../firebase'
import { departmentById } from '../data/constants'
import type {
  Channel,
  ChannelMessage,
  ChannelType,
  Reply,
  Thread,
  ThreadStatus,
  ThreadType,
  UserProfile
} from '../data/types'

export interface ChannelMeta {
  id: string
  spaceId: string
  name: string
  type: ChannelType
  description: string
  deptId?: string
}

export const CAMPUS_CHANNELS: ChannelMeta[] = [
  {
    id: 'campus_chat',
    spaceId: 'campus',
    name: 'Campus chat',
    type: 'chat',
    description: 'Live conversation with everyone at PVPPCOE'
  },
  {
    id: 'campus_doubts',
    spaceId: 'campus',
    name: 'Doubts',
    type: 'doubts',
    description: 'Ask questions and mark accepted answers'
  },
  {
    id: 'campus_events',
    spaceId: 'campus',
    name: 'Events and notices',
    type: 'events',
    description: 'Upcoming campus events and official notices'
  },
  {
    id: 'campus_seats',
    spaceId: 'campus',
    name: 'Open team seats',
    type: 'seats',
    description: 'Teams looking for members right now'
  },
  {
    id: 'campus_lost_found',
    spaceId: 'campus',
    name: 'Lost and found',
    type: 'lost_found',
    description: 'Report lost items or items found on campus'
  }
]

export function deptChannelsFor(deptId: string): ChannelMeta[] {
  const short = departmentById(deptId)?.short ?? deptId
  return [
    {
      id: `dept_${deptId}_chat`,
      spaceId: `dept_${deptId}`,
      name: 'Department chat',
      type: 'chat',
      description: `Live chat for ${short} students`,
      deptId
    },
    {
      id: `dept_${deptId}_doubts`,
      spaceId: `dept_${deptId}`,
      name: 'Doubts',
      type: 'doubts',
      description: `Subject questions and accepted answers in ${short}`,
      deptId
    },
    {
      id: `dept_${deptId}_notes`,
      spaceId: `dept_${deptId}`,
      name: 'Notes',
      type: 'notes',
      description: `Year and semester Google Drive links for ${short}`,
      deptId
    },
    {
      id: `dept_${deptId}_notices`,
      spaceId: `dept_${deptId}`,
      name: 'Notices',
      type: 'notices',
      description: `Pinned ${short} announcements from moderators`,
      deptId
    }
  ]
}

export async function ensureChannelDoc(meta: ChannelMeta): Promise<Channel> {
  const ref = doc(db, 'channels', meta.id)
  const snap = await getDoc(ref)
  if (snap.exists()) {
    const d = snap.data()
    return {
      id: snap.id,
      spaceId: String(d.spaceId ?? meta.spaceId),
      name: String(d.name ?? meta.name),
      type: (d.type as ChannelType) ?? meta.type,
      description: typeof d.description === 'string' ? d.description : meta.description,
      public: d.public !== false,
      memberUids: Array.isArray(d.memberUids) ? d.memberUids.map(String) : [],
      lastMessageAt: typeof d.lastMessageAt === 'number' ? d.lastMessageAt : null
    }
  }
  const payload = {
    spaceId: meta.spaceId,
    name: meta.name,
    type: meta.type,
    description: meta.description,
    public: true,
    memberUids: [],
    lastMessageAt: null
  }
  await setDoc(ref, payload, { merge: true })
  return { id: meta.id, ...payload }
}

function toChannelMessage(id: string, d: Record<string, unknown>): ChannelMessage {
  return {
    id,
    from: String(d.from ?? ''),
    fromName: String(d.fromName ?? ''),
    text: String(d.text ?? ''),
    imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : null,
    link: typeof d.link === 'string' ? d.link : null,
    replyToId: typeof d.replyToId === 'string' ? d.replyToId : null,
    reactions:
      d.reactions && typeof d.reactions === 'object'
        ? (d.reactions as Record<string, string[]>)
        : undefined,
    mentioned: Array.isArray(d.mentioned) ? d.mentioned.map(String) : undefined,
    pinned: d.pinned === true,
    reportCount: Number(d.reportCount ?? 0),
    at: Number(d.at ?? Date.now())
  }
}

export function subscribeChannelMessages(
  channelId: string,
  pageSize: number,
  cb: (messages: ChannelMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'channels', channelId, 'messages'),
    orderBy('at', 'desc'),
    limit(pageSize)
  )
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => toChannelMessage(d.id, d.data()))
      .reverse()
    cb(items)
  })
}

export async function fetchOlderChannelMessages(
  channelId: string,
  oldestAt: number,
  pageSize = 30
): Promise<ChannelMessage[]> {
  const q = query(
    collection(db, 'channels', channelId, 'messages'),
    orderBy('at', 'desc'),
    startAfter(oldestAt),
    limit(pageSize)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => toChannelMessage(d.id, d.data())).reverse()
}

export async function sendChannelMessage(
  channelId: string,
  sender: UserProfile,
  input: {
    text: string
    imageUrl?: string | null
    link?: string | null
    replyToId?: string | null
    mentionedUids?: string[]
  }
): Promise<void> {
  const now = Date.now()
  const msgRef = doc(collection(db, 'channels', channelId, 'messages'))
  const readRef = doc(db, 'users', sender.uid, 'reads', channelId)
  const channelRef = doc(db, 'channels', channelId)

  const batch = writeBatch(db)
  batch.set(msgRef, {
    from: sender.uid,
    fromName: sender.name,
    text: input.text.trim(),
    imageUrl: input.imageUrl ?? null,
    link: input.link?.trim() || null,
    replyToId: input.replyToId ?? null,
    mentioned: input.mentionedUids ?? [],
    pinned: false,
    reportCount: 0,
    at: now
  })
  batch.set(readRef, { lastMessageAt: serverTimestamp(), lastReadAt: now }, { merge: true })
  batch.update(channelRef, { lastMessageAt: now })

  for (const targetUid of input.mentionedUids ?? []) {
    if (targetUid === sender.uid) continue
    const nRef = doc(collection(db, 'users', targetUid, 'notifications'))
    batch.set(nRef, {
      uid: targetUid,
      kind: 'mention',
      title: `${sender.name} mentioned you`,
      body: input.text.trim().slice(0, 90),
      href: `/chats`,
      read: false,
      fromUid: sender.uid,
      createdAt: now
    })
  }

  await batch.commit()
}

export async function toggleChannelReaction(
  channelId: string,
  messageId: string,
  uid: string,
  emoji: string
): Promise<void> {
  const ref = doc(db, 'channels', channelId, 'messages', messageId)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) return
    const reactions = (snap.data().reactions as Record<string, string[]> | undefined) ?? {}
    const current = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : []
    const next = current.includes(uid)
      ? current.filter((id) => id !== uid)
      : [...current, uid]
    tx.update(ref, {
      reactions: {
        ...reactions,
        [emoji]: next
      }
    })
  })
}

export async function toggleChannelPin(
  channelId: string,
  messageId: string,
  pinned: boolean
): Promise<void> {
  await updateDoc(doc(db, 'channels', channelId, 'messages', messageId), { pinned })
}

export async function deleteChannelMessage(channelId: string, messageId: string): Promise<void> {
  await deleteDoc(doc(db, 'channels', channelId, 'messages', messageId))
}

export interface ChannelReadState {
  lastReadAt: number
  muted: boolean
}

export async function fetchChannelReadStates(
  uid: string
): Promise<Record<string, ChannelReadState>> {
  const snap = await getDocs(collection(db, 'users', uid, 'reads'))
  const out: Record<string, ChannelReadState> = {}
  snap.docs.forEach((d) => {
    const data = d.data()
    out[d.id] = {
      lastReadAt: Number(data.lastReadAt ?? 0),
      muted: data.muted === true
    }
  })
  return out
}

export async function markChannelRead(uid: string, channelId: string): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'reads', channelId),
    { lastReadAt: Date.now() },
    { merge: true }
  )
}

export async function setChannelMuted(
  uid: string,
  channelId: string,
  muted: boolean
): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'reads', channelId), { muted }, { merge: true })
}

/* ── Threads (Doubts, Notes, Events, Notices) ────────────────────────────── */

function toThread(id: string, channelId: string, d: Record<string, unknown>): Thread {
  return {
    id,
    channelId,
    type: (d.type as ThreadType) ?? 'doubt',
    authorUid: String(d.authorUid ?? ''),
    authorName: String(d.authorName ?? ''),
    authorDept: String(d.authorDept ?? ''),
    title: String(d.title ?? ''),
    text: String(d.text ?? ''),
    subject: typeof d.subject === 'string' ? d.subject : null,
    year: typeof d.year === 'string' ? d.year : null,
    semester: typeof d.semester === 'number' ? d.semester : null,
    link: typeof d.link === 'string' ? d.link : null,
    eventDate: typeof d.eventDate === 'number' ? d.eventDate : null,
    lastDate: typeof d.lastDate === 'number' ? d.lastDate : null,
    acceptedReplyId: typeof d.acceptedReplyId === 'string' ? d.acceptedReplyId : null,
    status: (d.status as ThreadStatus) ?? 'open',
    replyCount: Number(d.replyCount ?? 0),
    reportCount: Number(d.reportCount ?? 0),
    createdAt: Number(d.createdAt ?? Date.now())
  }
}

export async function fetchChannelThreads(channelId: string): Promise<Thread[]> {
  const q = query(
    collection(db, 'channels', channelId, 'threads'),
    orderBy('createdAt', 'desc'),
    limit(40)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => toThread(d.id, channelId, d.data()))
}

export async function createChannelThread(
  channelId: string,
  author: UserProfile,
  input: {
    type: ThreadType | 'notice'
    title: string
    text: string
    subject?: string | null
    year?: string | null
    semester?: number | null
    link?: string | null
    eventDate?: number | null
    lastDate?: number | null
  },
  isModerator = false
): Promise<string> {
  const ref = doc(collection(db, 'channels', channelId, 'threads'))
  const now = Date.now()
  const status: ThreadStatus =
    input.type === 'event' ? (isModerator ? 'live' : 'pending') : input.type === 'doubt' ? 'open' : 'live'

  const batch = writeBatch(db)
  batch.set(ref, {
    channelId,
    type: input.type,
    authorUid: author.uid,
    authorName: author.name,
    authorDept: author.dept,
    title: input.title.trim(),
    text: input.text.trim(),
    subject: input.subject?.trim() || null,
    year: input.year ?? null,
    semester: input.semester ?? null,
    link: input.link?.trim() || null,
    eventDate: input.eventDate ?? null,
    lastDate: input.lastDate ?? null,
    acceptedReplyId: null,
    status,
    replyCount: 0,
    reportCount: 0,
    createdAt: now
  })
  batch.update(doc(db, 'users', author.uid), { lastPostAt: serverTimestamp() })
  await batch.commit()
  return ref.id
}

export async function acceptDoubtReply(
  channelId: string,
  threadId: string,
  replyId: string | null
): Promise<void> {
  await updateDoc(doc(db, 'channels', channelId, 'threads', threadId), {
    acceptedReplyId: replyId,
    status: replyId ? 'solved' : 'open'
  })
}

export async function approveEventThread(channelId: string, threadId: string): Promise<void> {
  await updateDoc(doc(db, 'channels', channelId, 'threads', threadId), {
    status: 'live'
  })
}

export async function fetchThreadReplies(channelId: string, threadId: string): Promise<Reply[]> {
  const q = query(
    collection(db, 'channels', channelId, 'threads', threadId, 'replies'),
    orderBy('createdAt', 'asc')
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      authorUid: String(data.authorUid ?? ''),
      authorName: String(data.authorName ?? ''),
      authorDept: String(data.authorDept ?? ''),
      text: String(data.text ?? ''),
      createdAt: Number(data.createdAt ?? Date.now())
    }
  })
}

export async function addThreadReply(
  channelId: string,
  thread: Thread,
  author: UserProfile,
  text: string
): Promise<string> {
  const replyRef = doc(collection(db, 'channels', channelId, 'threads', thread.id, 'replies'))
  const now = Date.now()
  const batch = writeBatch(db)
  batch.set(replyRef, {
    authorUid: author.uid,
    authorName: author.name,
    authorDept: author.dept,
    text: text.trim(),
    createdAt: now
  })
  batch.update(doc(db, 'channels', channelId, 'threads', thread.id), {
    replyCount: increment(1)
  })
  if (thread.authorUid && thread.authorUid !== author.uid) {
    const nRef = doc(collection(db, 'users', thread.authorUid, 'notifications'))
    batch.set(nRef, {
      uid: thread.authorUid,
      kind: 'reply',
      title: `${author.name} replied to "${thread.title}"`,
      body: text.trim().slice(0, 90),
      href: '/chats',
      read: false,
      fromUid: author.uid,
      createdAt: now
    })
  }
  await batch.commit()
  return replyRef.id
}
