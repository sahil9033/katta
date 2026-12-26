import type { DeptId } from './constants'

export type DbTime = number

export type RequestPolicy = 'anyone' | 'dept' | 'nobody'

export interface UserProfile {
  uid: string
  name: string
  dept: DeptId | string
  year: string
  skills: string[]
  openToTeam: boolean
  photoUrl: string | null
  requestPolicy: RequestPolicy
  lastPostAt: DbTime | null
  onboardingComplete: boolean
  createdAt: DbTime | null
}

export interface PrivateUser {
  email: string
}

export type PostType = 'post' | 'doubt' | 'event' | 'team' | 'notes' | 'notice'
export type PostAudience = 'campus' | 'katta'
export type PostStatus = 'live' | 'pending' | 'hidden' | 'removed'

export interface Post {
  id: string
  type: PostType
  audience: PostAudience
  authorUid: string
  authorName: string
  authorDept: string
  authorPhotoUrl?: string | null
  title?: string | null
  text: string
  subject?: string | null
  semester?: number | null
  imageUrl?: string | null
  link?: string | null
  eventDate?: DbTime | null
  lastDate?: DbTime | null
  teamId?: string | null
  acceptedReplyId?: string | null
  likeCount: number
  replyCount: number
  reportCount: number
  status: PostStatus
  createdAt: DbTime
}

export interface Reply {
  id: string
  authorUid: string
  authorName: string
  authorDept: string
  authorPhotoUrl?: string | null
  text: string
  createdAt: DbTime
}

export type TeamKind = 'event' | 'mini_project' | 'study_group' | 'sports'
export type TeamStatus = 'open' | 'closed'

export interface TeamSeat {
  role: string
  uid: string | null
  name?: string | null
  dept?: string | null
}

export interface Team {
  id: string
  title: string
  kind: TeamKind
  eventName?: string | null
  eventPostId?: string | null
  ownerUid: string
  ownerName: string
  ownerDept: string
  ownerYear: string
  seats: TeamSeat[]
  memberUids: string[]
  memberDepts: string[]
  skills: string[]
  openCount: number
  note: string
  rule?: string | null
  lastDate: DbTime
  status: TeamStatus
  chatId?: string | null
  createdAt: DbTime
}

export type TeamRequestStatus = 'pending' | 'accepted' | 'declined'

export interface TeamRequest {
  uid: string
  name: string
  dept: string
  year: string
  seatIndex: number
  note: string
  status: TeamRequestStatus
  createdAt: DbTime
}

export type FriendshipStatus = 'pending' | 'accepted' | 'declined'

export interface Friendship {
  id: string // `${uidA}_${uidB}` sorted
  uids: [string, string]
  status: FriendshipStatus
  requestedBy: string
  note?: string | null
  names?: Record<string, string>
  depts?: Record<string, string>
  updatedAt: DbTime
}

export type ChatType = 'dm' | 'team' | 'campus' | 'dept'

export interface Chat {
  id: string
  type: ChatType
  title?: string | null
  teamId?: string | null
  memberUids: string[]
  memberNames?: Record<string, string>
  memberDepts?: Record<string, string>
  lastMessage: string
  lastAt: DbTime
  unread: Record<string, number>
}

export interface ChatMessage {
  id: string
  from: string
  fromName: string
  text: string
  imageUrl?: string | null
  replyToId?: string | null
  replyToText?: string | null
  at: DbTime
}

export interface Report {
  id: string
  targetPath: string
  targetType: 'post' | 'reply' | 'chat' | 'user'
  reporterUid: string
  reason: string
  snapshot?: unknown
  resolved: boolean
  createdAt: DbTime
}

export interface ModeratorDoc {
  uid: string
  dept: string
}
