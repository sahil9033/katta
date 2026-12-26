/**
 * One-time migration script: moves existing Realtime Database users to Firestore.
 * Leaves the old Realtime Database data untouched until you confirm removal.
 *
 * Run with: npm run migrate:rtdb
 */
import 'dotenv/config'
import { initializeApp } from 'firebase/app'
import { get, getDatabase, ref } from 'firebase/database'
import { doc, getFirestore, writeBatch } from 'firebase/firestore'

const app = initializeApp({
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.VITE_FIREBASE_DATABASE_URL,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID
})

const rtdb = getDatabase(app)
const fs = getFirestore(app)

async function main() {
  const snap = await get(ref(rtdb, 'users'))
  if (!snap.exists()) {
    console.log('No RTDB users found.')
    return
  }

  const users = snap.val() as Record<string, Record<string, unknown>>
  const entries = Object.entries(users)
  const batch = writeBatch(fs)

  for (const [uid, u] of entries) {
    batch.set(
      doc(fs, 'users', uid),
      {
        name: String(u.name ?? ''),
        dept: String(u.department ?? ''),
        year: String(u.year ?? ''),
        skills: Array.isArray(u.skills) ? u.skills : [],
        openToTeam: false,
        photoUrl: typeof u.photoURL === 'string' ? u.photoURL : null,
        requestPolicy: 'anyone',
        lastPostAt: null,
        onboardingComplete: u.onboardingComplete === true,
        createdAt: typeof u.createdAt === 'number' ? u.createdAt : Date.now()
      },
      { merge: true }
    )
    if (typeof u.email === 'string' && u.email) {
      batch.set(
        doc(fs, 'private', uid),
        { email: u.email.toLowerCase() },
        { merge: true }
      )
    }
    if (u.isModerator === true) {
      batch.set(
        doc(fs, 'moderators', uid),
        { dept: String(u.department ?? 'COMP') },
        { merge: true }
      )
    }
  }

  await batch.commit()
  console.log(`Migrated ${entries.length} users from RTDB to Firestore.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
