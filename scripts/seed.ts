/**
 * Sample data seed script for Katta v2 (development / pre-launch only).
 * Never import this file inside src/.
 *
 * Run with: npm run seed
 */
import 'dotenv/config'
import { initializeApp } from 'firebase/app'
import { doc, getFirestore, setDoc } from 'firebase/firestore'

const app = initializeApp({
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID
})

const db = getFirestore(app)

async function main() {
  const now = Date.now()
  const day = 86_400_000

  await setDoc(doc(db, 'posts', 'seed_event_sih'), {
    type: 'event',
    audience: 'campus',
    authorUid: 'seed_mod',
    authorName: 'PVPPCOE Innovation Cell',
    authorDept: 'COMP',
    title: 'Smart India Hackathon (SIH) Internal Round',
    text: 'Register your 6-member team with at least one female member before the deadline.',
    eventDate: now + day * 10,
    lastDate: now + day * 5,
    likeCount: 12,
    replyCount: 0,
    reportCount: 0,
    status: 'live',
    createdAt: now
  })

  await setDoc(doc(db, 'teams', 'seed_team_sih'), {
    title: 'SIH Hardware + AI Team',
    kind: 'event',
    eventName: 'Smart India Hackathon',
    eventPostId: 'seed_event_sih',
    ownerUid: 'seed_mod',
    ownerName: 'Aarav',
    ownerDept: 'COMP',
    ownerYear: 'TE',
    seats: [
      { role: 'Lead', uid: 'seed_mod', name: 'Aarav', dept: 'COMP' },
      { role: 'Frontend', uid: null },
      { role: 'ML / AI', uid: null },
      { role: 'Embedded', uid: null },
      { role: 'Design', uid: null },
      { role: 'Female member', uid: null }
    ],
    memberUids: ['seed_mod'],
    memberDepts: ['COMP'],
    skills: ['React', 'Python', 'Embedded / IoT'],
    openCount: 5,
    note: 'Looking for motivated SE/TE builders from any branch.',
    rule: 'At least one female member, everyone from our college',
    lastDate: now + day * 5,
    status: 'open',
    chatId: null,
    createdAt: now
  })

  console.log('Seeded sample event and team.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
