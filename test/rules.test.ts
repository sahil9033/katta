// Firestore security rule tests for Katta v2.
// Run with: npm run test:rules
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment
} from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

let env: RulesTestEnvironment

const student = (uid: string) =>
  env.authenticatedContext(uid, {
    email_verified: true,
    email: `${uid}@pvppcoe.ac.in`
  })

const unverified = (uid: string) =>
  env.authenticatedContext(uid, {
    email_verified: false,
    email: `${uid}@pvppcoe.ac.in`
  })

const outsider = (uid: string) =>
  env.authenticatedContext(uid, {
    email_verified: true,
    email: `${uid}@gmail.com`
  })

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'katta-v2-rules-test',
    firestore: { rules: read('../firestore.rules') }
  })

  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'users', 'alice'), {
      name: 'Alice',
      dept: 'COMP',
      year: 'SE',
      skills: ['React'],
      openToTeam: true,
      lastPostAt: null,
      onboardingComplete: true
    })
    await setDoc(doc(db, 'users', 'bob'), {
      name: 'Bob',
      dept: 'IT',
      year: 'TE',
      skills: ['Python'],
      openToTeam: true,
      lastPostAt: null,
      onboardingComplete: true
    })
    await setDoc(doc(db, 'private', 'alice'), { email: 'alice@pvppcoe.ac.in' })
    await setDoc(doc(db, 'moderators', 'mod1'), { dept: 'COMP' })
    await setDoc(doc(db, 'chats', 'dm_alice_bob'), {
      type: 'dm',
      memberUids: ['alice', 'bob'],
      lastMessage: 'hi',
      lastAt: Date.now()
    })
    await setDoc(doc(db, 'chats', 'dm_alice_bob', 'messages', 'm1'), {
      from: 'alice',
      text: 'hello',
      at: Date.now()
    })
    await setDoc(doc(db, 'teams', 't1'), {
      title: 'SIH Team',
      ownerUid: 'alice',
      memberUids: ['alice'],
      status: 'open'
    })
  })
})

afterAll(async () => {
  await env.cleanup()
})

describe('college email and verification gate', () => {
  it('blocks unverified and non-college accounts from reading anything', async () => {
    await assertFails(getDoc(doc(unverified('alice').firestore(), 'users', 'alice')))
    await assertFails(getDoc(doc(outsider('evil').firestore(), 'users', 'alice')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users', 'alice')))
  })

  it('keeps private/{uid} owner-only', async () => {
    await assertSucceeds(getDoc(doc(student('alice').firestore(), 'private', 'alice')))
    await assertFails(getDoc(doc(student('bob').firestore(), 'private', 'alice')))
  })
})

describe('chats and friendships', () => {
  it('blocks a stranger from reading or sending a direct message', async () => {
    await assertFails(
      getDoc(doc(student('charlie').firestore(), 'chats', 'dm_alice_bob', 'messages', 'm1'))
    )
    await assertFails(
      setDoc(doc(student('charlie').firestore(), 'chats', 'dm_alice_bob', 'messages', 'm2'), {
        from: 'charlie',
        text: 'spam',
        at: Date.now()
      })
    )
    await assertSucceeds(
      setDoc(doc(student('bob').firestore(), 'chats', 'dm_alice_bob', 'messages', 'm3'), {
        from: 'bob',
        text: 'hey alice',
        at: Date.now()
      })
    )
  })

  it('allows verified students to read and post in campus_all and dept rooms', async () => {
    await assertSucceeds(
      setDoc(doc(student('alice').firestore(), 'chats', 'campus_all'), {
        type: 'campus',
        title: 'All Campus Chat',
        memberUids: [],
        lastMessage: 'hi',
        lastAt: Date.now()
      })
    )
    await assertSucceeds(
      setDoc(doc(student('bob').firestore(), 'chats', 'campus_all', 'messages', 'c1'), {
        from: 'bob',
        text: 'hello campus',
        at: Date.now()
      })
    )
    await assertFails(
      setDoc(doc(outsider('evil').firestore(), 'chats', 'campus_all', 'messages', 'c2'), {
        from: 'evil',
        text: 'spam',
        at: Date.now()
      })
    )
  })

  it('allows only the receiver to accept a friend request', async () => {
    await assertSucceeds(
      setDoc(doc(student('alice').firestore(), 'friendships', 'alice_charlie'), {
        uids: ['alice', 'charlie'],
        requestedBy: 'alice',
        status: 'pending',
        updatedAt: Date.now()
      })
    )
    await assertFails(
      updateDoc(doc(student('alice').firestore(), 'friendships', 'alice_charlie'), {
        status: 'accepted'
      })
    )
    await assertSucceeds(
      updateDoc(doc(student('charlie').firestore(), 'friendships', 'alice_charlie'), {
        status: 'accepted'
      })
    )
  })
})

describe('posts, teams, and moderators', () => {
  it('allows only moderators to publish notices', async () => {
    await assertFails(
      setDoc(doc(student('alice').firestore(), 'posts', 'n1'), {
        type: 'notice',
        audience: 'campus',
        authorUid: 'alice',
        text: 'fake notice',
        status: 'live',
        createdAt: Date.now()
      })
    )
    await assertSucceeds(
      setDoc(doc(student('mod1').firestore(), 'posts', 'n2'), {
        type: 'notice',
        audience: 'campus',
        authorUid: 'mod1',
        text: 'official notice',
        status: 'live',
        createdAt: Date.now()
      })
    )
  })

  it('allows only the team owner to accept a seat request', async () => {
    await assertSucceeds(
      setDoc(doc(student('bob').firestore(), 'teams', 't1', 'requests', 'bob'), {
        uid: 'bob',
        seatIndex: 1,
        note: 'I know React',
        status: 'pending',
        createdAt: Date.now()
      })
    )
    await assertFails(
      updateDoc(doc(student('bob').firestore(), 'teams', 't1', 'requests', 'bob'), {
        status: 'accepted'
      })
    )
    await assertSucceeds(
      updateDoc(doc(student('alice').firestore(), 'teams', 't1', 'requests', 'bob'), {
        status: 'accepted'
      })
    )
  })
})
