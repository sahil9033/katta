/** Milliseconds since epoch, as stored in Realtime Database. */
export type DbTime = number

export interface AppUser {
  uid: string
  name: string
  email: string // hidden from other students
  department: string
  year: string
  skills: string[]
  photoURL: string | null
  isModerator: boolean
  onboardingComplete: boolean
  createdAt: DbTime | null
}

/** Audience targeting: college-wide, or any mix of departments and years. */
export interface Audience {
  all: boolean
  departments: string[]
  years: string[]
}

export type PostStatus = 'pending' | 'approved' | 'rejected' | 'removed'
export type PostType = 'post' | 'ask' | 'teamup' | 'event' | 'notice' | 'poster'

/** What a Team-up post needs. */
export interface TeamInfo {
  skills: string[]
  slots: number
  deadline: DbTime | null
}

/** Cached totals written by Cloud Functions, never by clients. */
export interface PostCounts {
  replies: number
  helpful: number
}

export interface Post {
  id: string
  title: string
  body: string
  type: PostType
  posterUrl: string | null
  media?: string[]
  subject?: string | null
  team?: TeamInfo | null
  counts?: PostCounts | null
  eventDate: DbTime | null
  lastDate: DbTime | null // last date to apply / register
  link: string | null
  audience: Audience
  kattaId?: string | null
  /** The answer the asker marked as accepted, on an Ask. */
  acceptedCommentId?: string | null
  /** Poll attached to a Post. Counts come from Cloud Functions. */
  poll?: Poll | null
  /** Phase 4 — "hide my name" Ask. The real author lives in maskedAuthors/{pid}. */
  masked?: boolean
  organiserId: string
  organiserName: string
  organiserVerified: boolean
  status: PostStatus
  createdAt: DbTime | null
}

export type KattaType = 'campus' | 'dept' | 'interest'

/** A community. Campus and department Kattas always exist; interest Kattas are opt-in. */
export interface Katta {
  id: string
  type: KattaType
  name: string
  about: string
  deptId: string | null
}

/** One reply. `parentId` gives a single level of threading. */
export interface Comment {
  id: string
  authorUid: string
  authorName: string
  body: string
  parentId: string | null
  /** Set on the one answer the asker accepted. */
  accepted?: boolean
  createdAt: DbTime | null
}

export interface PollOption {
  id: string
  text: string
  votes: number
}

/** A simple poll attached to a Post. Counts are written by Cloud Functions. */
export interface Poll {
  question: string
  options: PollOption[]
  closesAt: DbTime | null
}

/** Someone asks the Library for material; another student fills it. */
export interface NoteRequest {
  id: string
  department: string
  year: string
  semester: number
  subject: string
  note: string
  requesterId: string
  requesterName: string
  filledBy: string | null
  createdAt: DbTime | null
}

export type NotificationType = 'reply' | 'accepted' | 'team' | 'notice' | 'reminder'

/** Written by Cloud Functions. A student reads only their own. */
export interface AppNotification {
  id: string
  type: NotificationType
  text: string
  link: string | null
  createdAt: DbTime | null
  read: boolean
}

export type NoteType = 'notes' | 'paper' | 'lab' | 'syllabus'

export interface Note {
  id: string
  title: string
  department: string
  year: string
  semester: number
  subject: string
  type: NoteType
  fileUrl: string
  fileName: string
  uploadedBy: string
  uploadedByName: string
  createdAt: DbTime | null
}

export interface Report {
  id: string
  targetType: 'post' | 'comment'
  targetId: string
  reason: string
  reporterId: string
  createdAt: DbTime | null
  resolved: boolean
}

/** A campus event shown to logged-out visitors. No student names or photos. */
export interface PublicEvent {
  id: string
  title: string
  date: DbTime | null
  venue: string | null
}
