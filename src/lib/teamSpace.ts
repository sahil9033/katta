import { arrayRemove, doc, getDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import type { TeamSeat } from '../data/types'

export interface TeamLinkItem {
  id: string
  title: string
  url: string
  addedBy: string
}

export interface TeamTaskItem {
  id: string
  text: string
  done: boolean
  addedBy: string
}

export async function fetchTeamSpaceData(teamId: string): Promise<{
  links: TeamLinkItem[]
  tasks: TeamTaskItem[]
}> {
  const snap = await getDoc(doc(db, 'teams', teamId))
  if (!snap.exists()) return { links: [], tasks: [] }
  const data = snap.data()
  return {
    links: Array.isArray(data.links) ? (data.links as TeamLinkItem[]) : [],
    tasks: Array.isArray(data.tasks) ? (data.tasks as TeamTaskItem[]) : []
  }
}

export async function saveTeamLinks(teamId: string, links: TeamLinkItem[]): Promise<void> {
  await updateDoc(doc(db, 'teams', teamId), { links })
}

export async function saveTeamTasks(teamId: string, tasks: TeamTaskItem[]): Promise<void> {
  await updateDoc(doc(db, 'teams', teamId), { tasks })
}

export async function removeTeamMember(
  teamId: string,
  memberUid: string,
  seats: TeamSeat[],
  chatId?: string | null
): Promise<void> {
  const nextSeats = seats.map((s) =>
    s.uid === memberUid ? { ...s, uid: null, name: null, dept: null } : s
  )
  const openCount = nextSeats.filter((s) => !s.uid).length
  await updateDoc(doc(db, 'teams', teamId), {
    seats: nextSeats,
    memberUids: arrayRemove(memberUid),
    openCount,
    status: openCount > 0 ? 'open' : 'closed'
  })
  if (chatId) {
    await updateDoc(doc(db, 'chats', chatId), {
      memberUids: arrayRemove(memberUid)
    })
  }
}

export async function transferTeamOwner(
  teamId: string,
  newOwnerUid: string,
  newOwnerName: string,
  newOwnerDept: string
): Promise<void> {
  await updateDoc(doc(db, 'teams', teamId), {
    ownerUid: newOwnerUid,
    ownerName: newOwnerName,
    ownerDept: newOwnerDept
  })
}
