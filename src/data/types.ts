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
export type PostType = 'notice' | 'event' | 'poster'

export interface Post {
  id: string
  title: string
  body: string
  type: PostType
  posterUrl: string | null
  eventDate: DbTime | null
  lastDate: DbTime | null // last date to apply / register
  link: string | null
  audience: Audience
  organiserId: string
  organiserName: string
  organiserVerified: boolean
  status: PostStatus
  createdAt: DbTime | null
}

export type NoteType = 'notes' | 'paper'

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
