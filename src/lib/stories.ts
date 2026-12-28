import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where
} from 'firebase/firestore'
import { db } from '../firebase'
import type { Story, UserProfile } from '../data/types'

const STORY_TTL_MS = 86_400_000

export async function fetchActiveStories(): Promise<Story[]> {
  const now = Date.now()
  const q = query(
    collection(db, 'stories'),
    where('expiresAt', '>', now),
    orderBy('expiresAt', 'desc'),
    limit(20)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      authorUid: String(data.authorUid ?? ''),
      authorName: String(data.authorName ?? ''),
      authorDept: String(data.authorDept ?? ''),
      imageUrl: String(data.imageUrl ?? ''),
      createdAt: Number(data.createdAt ?? now),
      expiresAt: Number(data.expiresAt ?? now)
    }
  })
}

export async function createStory(author: UserProfile, imageUrl: string): Promise<string> {
  const ref = doc(collection(db, 'stories'))
  const now = Date.now()
  await setDoc(ref, {
    authorUid: author.uid,
    authorName: author.name,
    authorDept: author.dept,
    imageUrl,
    createdAt: now,
    expiresAt: now + STORY_TTL_MS
  })
  return ref.id
}

export async function deleteStory(storyId: string): Promise<void> {
  await deleteDoc(doc(db, 'stories', storyId))
}
