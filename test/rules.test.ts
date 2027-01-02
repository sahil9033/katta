// Firestore security rule tests for Katta v3.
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
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore'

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
    projectId: 'katta-v3-rules-test',
    firestore: { rules: read('../firestore.rules') }
  })

  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'users', 'alice'), {
      name: 'Alice',
      dept: 'COMP',
      year: 'SE',
      skills: ['React', 'TS', 'Node'],
      openToTeam: true,
      lastPostAt: null,
      pendingTeamRequests: [],
      onboardingComplete: true
    })
    await setDoc(doc(db, 'users', 'bob'), {
      name: 'Bob',
      dept: 'IT',
      year: 'TE',
      skills: ['Python', 'SQL', 'ML'],
      openToTeam: true,
      lastPostAt: null,
      pendingTeamRequests: [],
      onboardingComplete: true
    })
    await setDoc(doc(db, 'users', 'charlie'), {
      name: 'Charlie',
      dept: 'ECS',
      year: 'FE',
      skills: ['C', 'C++', 'IoT'],
      openToTeam: true,
      lastPostAt: null,
      pendingTeamRequests: [],
      onboardingComplete: true
    })
    await setDoc(doc(db, 'users', 'mutedUser'), {
      name: 'Muted',
      dept: 'COMP',
      year: 'SE',
      skills: ['Java', 'CSS', 'HTML'],
      openToTeam: false,
      mutedUntil: Date.now() + 3600_000,
      mutedBy: 'mod1',
      lastPostAt: null,
      onboardingComplete: true
    })
    await setDoc(doc(db, 'users', 'mod1'), {
      name: 'Mod',
      dept: 'COMP',
      year: 'BE',
      skills: ['React', 'Go', 'Docker'],
      openToTeam: false,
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
    await setDoc(doc(db, 'spaces', 'team_t1'), {
      name: 'SIH Team',
      type: 'team',
      teamId: 't1',
      public: false,
      memberUids: ['alice']
    })
    await setDoc(doc(db, 'spaces', 'team_t1', 'channels', 'team_t1_chat'), {
      name: 'Team chat',
      type: 'chat'
    })
    await setDoc(doc(db, 'channels', 'team_t1_chat'), {
      spaceId: 'team_t1',
      name: 'Team chat',
      type: 'chat',
      public: false,
      memberUids: ['alice'],
      lastMessageAt: null
    })
    await setDoc(doc(db, 'channels', 'team_t1_chat', 'messages', 'tm1'), {
      from: 'alice',
      fromName: 'Alice',
      text: 'private plan',
      reportCount: 0,
      at: Date.now()
    })
    await setDoc(doc(db, 'channels', 'campus_chat'), {
      spaceId: 'campus',
      name: 'Campus chat',
      type: 'chat',
      public: true,
      memberUids: [],
      lastMessageAt: null
    })
    await setDoc(doc(db, 'posts', 'p_report'), {
      type: 'post',
      audience: 'campus',
      authorUid: 'bob',
      text: 'test post',
      likeCount: 0,
      replyCount: 0,
      reportCount: 2,
      status: 'live',
      createdAt: Date.now()
    })
    await setDoc(doc(db, 'stories', 's_expired'), {
      authorUid: 'bob',
      authorName: 'Bob',
      authorDept: 'IT',
      imageUrl: 'https://example.com/old.jpg',
      createdAt: Date.now() - 90_000_000,
      expiresAt: Date.now() - 1000
    })
    await setDoc(doc(db, 'stories', 's_active'), {
      authorUid: 'bob',
      authorName: 'Bob',
      authorDept: 'IT',
      imageUrl: 'https://example.com/new.jpg',
      createdAt: Date.now(),
      expiresAt: Date.now() + 80_000_000
    })
  })
})

afterAll(async () => {
  await env.cleanup()
})

describe('college email, verification, and profile integrity', () => {
  it('blocks unverified and non-college accounts from reading anything', async () => {
    await assertFails(getDoc(doc(unverified('alice').firestore(), 'users', 'alice')))
    await assertFails(getDoc(doc(outsider('evil').firestore(), 'users', 'alice')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users', 'alice')))
  })

  it('keeps private/{uid} owner-only', async () => {
    await assertSucceeds(getDoc(doc(student('alice').firestore(), 'private', 'alice')))
    await assertFails(getDoc(doc(student('bob').firestore(), 'private', 'alice')))
  })

  it('prevents owner from clearing mute or forging lastPostAt', async () => {
    await assertFails(
      updateDoc(doc(student('mutedUser').firestore(), 'users', 'mutedUser'), {
        mutedUntil: null
      })
    )
    await assertFails(
      updateDoc(doc(student('alice').firestore(), 'users', 'alice'), {
        lastPostAt: 0
      })
    )
  })
})

describe('spaces, channels, rate limits, and stories', () => {
  it('blocks non-members from reading private team spaces and channels', async () => {
    await assertFails(getDoc(doc(student('bob').firestore(), 'spaces', 'team_t1')))
    await assertFails(getDoc(doc(student('bob').firestore(), 'spaces', 'team_t1', 'channels', 'team_t1_chat')))
    await assertFails(getDoc(doc(student('bob').firestore(), 'channels', 'team_t1_chat', 'messages', 'tm1')))
    await assertSucceeds(getDoc(doc(student('alice').firestore(), 'channels', 'team_t1_chat', 'messages', 'tm1')))
  })

  it('blocks students from creating arbitrary public spaces', async () => {
    await assertFails(
      setDoc(doc(student('alice').firestore(), 'spaces', 'my_public_club'), {
        name: 'My Club',
        type: 'campus',
        public: true,
        memberUids: ['alice']
      })
    )
  })

  it('enforces 3s message rate limit and blocks muted users', async () => {
    const aliceDb = student('alice').firestore()
    const b1 = writeBatch(aliceDb)
    b1.set(doc(aliceDb, 'channels', 'campus_chat', 'messages', 'cm1'), {
      from: 'alice',
      fromName: 'Alice',
      text: 'first message',
      reportCount: 0,
      at: Date.now()
    })
    b1.set(doc(aliceDb, 'users', 'alice', 'reads', 'campus_chat'), {
      lastMessageAt: serverTimestamp()
    }, { merge: true })
    await assertSucceeds(b1.commit())

    // Second message immediately within 3s must fail
    const b2 = writeBatch(aliceDb)
    b2.set(doc(aliceDb, 'channels', 'campus_chat', 'messages', 'cm2'), {
      from: 'alice',
      fromName: 'Alice',
      text: 'too fast',
      reportCount: 0,
      at: Date.now()
    })
    b2.set(doc(aliceDb, 'users', 'alice', 'reads', 'campus_chat'), {
      lastMessageAt: serverTimestamp()
    }, { merge: true })
    await assertFails(b2.commit())

    // Muted user cannot send messages
    const mutedDb = student('mutedUser').firestore()
    const bm = writeBatch(mutedDb)
    bm.set(doc(mutedDb, 'channels', 'campus_chat', 'messages', 'cm_muted'), {
      from: 'mutedUser',
      fromName: 'Muted',
      text: 'muted',
      reportCount: 0,
      at: Date.now()
    })
    bm.set(doc(mutedDb, 'users', 'mutedUser', 'reads', 'campus_chat'), {
      lastMessageAt: serverTimestamp()
    }, { merge: true })
    await assertFails(bm.commit())
  })

  it('denies reading expired stories and rejects >24h story creation', async () => {
    await assertFails(getDoc(doc(student('alice').firestore(), 'stories', 's_expired')))
    await assertSucceeds(getDoc(doc(student('alice').firestore(), 'stories', 's_active')))
    await assertFails(
      setDoc(doc(student('alice').firestore(), 'stories', 's_too_long'), {
        authorUid: 'alice',
        authorName: 'Alice',
        authorDept: 'COMP',
        imageUrl: 'https://example.com/long.jpg',
        createdAt: Date.now(),
        expiresAt: Date.now() + 200_000_000
      })
    )
  })
})

describe('chats and friendships', () => {
  it('blocks a stranger from reading, creating, or sending a direct message', async () => {
    await assertFails(
      getDoc(doc(student('charlie').firestore(), 'chats', 'dm_alice_bob', 'messages', 'm1'))
    )
    await assertFails(
      setDoc(doc(student('charlie').firestore(), 'chats', 'dm_alice_charlie'), {
        type: 'dm',
        memberUids: ['alice', 'charlie'],
        lastMessage: 'hi',
        lastAt: Date.now()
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

  it('allows only the receiver to accept a friend request, then allows DM creation', async () => {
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
    // Atomic accept + DM chat creation in a single writeBatch (matches respondFriendRequest)
    const charlieDb = student('charlie').firestore()
    const acceptBatch = writeBatch(charlieDb)
    acceptBatch.update(doc(charlieDb, 'friendships', 'alice_charlie'), {
      status: 'accepted',
      updatedAt: Date.now()
    })
    acceptBatch.set(doc(charlieDb, 'chats', 'dm_alice_charlie'), {
      type: 'dm',
      memberUids: ['alice', 'charlie'],
      lastMessage: 'You are now friends',
      lastAt: Date.now()
    })
    await assertSucceeds(acceptBatch.commit())
  })
})

describe('posts, reports, teams, and notifications', () => {
  it('allows only moderators to publish notices and requires atomic lastPostAt', async () => {
    const aliceDb = student('alice').firestore()
    await assertFails(
      setDoc(doc(aliceDb, 'posts', 'n_no_batch'), {
        type: 'post',
        audience: 'campus',
        authorUid: 'alice',
        text: 'bypass attempt',
        reportCount: 0,
        status: 'live',
        createdAt: Date.now()
      })
    )

    const modDb = student('mod1').firestore()
    const bMod = writeBatch(modDb)
    bMod.set(doc(modDb, 'posts', 'n2'), {
      type: 'notice',
      audience: 'campus',
      authorUid: 'mod1',
      text: 'official notice',
      reportCount: 0,
      status: 'live',
      createdAt: Date.now()
    })
    bMod.update(doc(modDb, 'users', 'mod1'), {
      lastPostAt: serverTimestamp()
    })
    await assertSucceeds(bMod.commit())
  })

  it('allows post after >60s Timestamp lastPostAt, enforces 60s limit, blocks muted, and allows author readback', async () => {
    const bobDb = student('bob').firestore()

    // First post with lastPostAt: null succeeds and is immediately readable
    const b1 = writeBatch(bobDb)
    b1.set(doc(bobDb, 'posts', 'p_bob_1'), {
      type: 'post',
      audience: 'campus',
      authorUid: 'bob',
      text: 'first post',
      reportCount: 0,
      status: 'live',
      createdAt: Date.now()
    })
    b1.update(doc(bobDb, 'users', 'bob'), { lastPostAt: serverTimestamp() })
    await assertSucceeds(b1.commit())
    await assertSucceeds(getDoc(doc(bobDb, 'posts', 'p_bob_1')))

    // Second post within 60s is denied
    const bTooSoon = writeBatch(bobDb)
    bTooSoon.set(doc(bobDb, 'posts', 'p_bob_too_soon'), {
      type: 'post',
      audience: 'campus',
      authorUid: 'bob',
      text: 'too soon',
      reportCount: 0,
      status: 'live',
      createdAt: Date.now()
    })
    bTooSoon.update(doc(bobDb, 'users', 'bob'), { lastPostAt: serverTimestamp() })
    await assertFails(bTooSoon.commit())

    // Regression: after 60s with Firestore Timestamp lastPostAt, posting succeeds
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users', 'bob'), {
        lastPostAt: Timestamp.fromMillis(Date.now() - 120_000)
      })
    })
    const bAfter60s = writeBatch(bobDb)
    bAfter60s.set(doc(bobDb, 'posts', 'p_bob_2'), {
      type: 'event',
      audience: 'campus',
      authorUid: 'bob',
      text: 'pending event after 60s',
      reportCount: 0,
      status: 'pending',
      createdAt: Date.now()
    })
    bAfter60s.update(doc(bobDb, 'users', 'bob'), { lastPostAt: serverTimestamp() })
    await assertSucceeds(bAfter60s.commit())
    await assertSucceeds(getDoc(doc(bobDb, 'posts', 'p_bob_2')))

    // Muted student cannot publish
    const mutedDb = student('mutedUser').firestore()
    const bMuted = writeBatch(mutedDb)
    bMuted.set(doc(mutedDb, 'posts', 'p_muted'), {
      type: 'post',
      audience: 'campus',
      authorUid: 'mutedUser',
      text: 'muted post',
      reportCount: 0,
      status: 'live',
      createdAt: Date.now()
    })
    bMuted.update(doc(mutedDb, 'users', 'mutedUser'), { lastPostAt: serverTimestamp() })
    await assertFails(bMuted.commit())

    // Only the author or a moderator can delete a post
    const aliceDb = student('alice').firestore()
    await assertFails(deleteDoc(doc(aliceDb, 'posts', 'p_bob_1')))
    await assertFails(deleteDoc(doc(unverified('bob').firestore(), 'posts', 'p_bob_1')))
    await assertFails(deleteDoc(doc(outsider('bob').firestore(), 'posts', 'p_bob_1')))
    await assertSucceeds(deleteDoc(doc(bobDb, 'posts', 'p_bob_1')))
    await assertSucceeds(getDoc(doc(aliceDb, 'posts', 'p_bob_1')))
    await assertSucceeds(deleteDoc(doc(student('mod1').firestore(), 'posts', 'p_bob_2')))
  })

  it('allows creating a team with its team chat and team post atomically', async () => {
    const charlieDb = student('charlie').firestore()
    const bTeam = writeBatch(charlieDb)
    bTeam.set(doc(charlieDb, 'teams', 't_atomic_1'), {
      title: 'Official Dev Team',
      kind: 'event',
      ownerUid: 'charlie',
      memberUids: ['charlie'],
      seats: [{ role: 'Lead', uid: 'charlie' }, { role: 'Anyone', uid: null }],
      openCount: 1,
      status: 'open',
      chatId: 'c_atomic_1',
      createdAt: Date.now()
    })
    bTeam.set(doc(charlieDb, 'chats', 'c_atomic_1'), {
      type: 'team',
      title: 'Official Dev Team',
      teamId: 't_atomic_1',
      memberUids: ['charlie'],
      lastMessage: 'Charlie started the team',
      lastAt: Date.now()
    })
    bTeam.set(doc(charlieDb, 'posts', 'p_atomic_1'), {
      type: 'team',
      audience: 'campus',
      authorUid: 'charlie',
      title: 'Official Dev Team',
      text: 'Join us',
      teamId: 't_atomic_1',
      likeCount: 0,
      replyCount: 0,
      reportCount: 0,
      status: 'live',
      createdAt: Date.now()
    })
    bTeam.update(doc(charlieDb, 'users', 'charlie'), { lastPostAt: serverTimestamp() })
    await assertSucceeds(bTeam.commit())

    // Stranger cannot create a team chat for a non-existent team
    await assertFails(
      setDoc(doc(student('alice').firestore(), 'chats', 'c_fake_team'), {
        type: 'team',
        teamId: 'non_existent_team',
        memberUids: ['alice'],
        lastAt: Date.now()
      })
    )
  })

  it('enforces one report per user and hides post at 3 reports', async () => {
    const aliceDb = student('alice').firestore()
    // Non-moderator student can check non-existent report doc before submitting
    await assertSucceeds(getDoc(doc(aliceDb, 'reports', 'p_report_alice')))
    await assertFails(
      updateDoc(doc(aliceDb, 'posts', 'p_report'), { status: 'hidden' })
    )
    // Atomic 3rd report hides post
    const b = writeBatch(aliceDb)
    b.update(doc(aliceDb, 'posts', 'p_report'), { reportCount: 3, status: 'hidden' })
    b.set(doc(aliceDb, 'reports', 'p_report_alice'), {
      targetId: 'p_report',
      targetPath: 'posts/p_report',
      targetType: 'post',
      reporterUid: 'alice',
      reason: 'Spam',
      resolved: false,
      createdAt: Date.now()
    })
    await assertSucceeds(b.commit())
    // Other students cannot read someone else's existing report
    await assertFails(getDoc(doc(student('bob').firestore(), 'reports', 'p_report_alice')))
  })

  it('allows only the team owner to accept a seat request and caps pending requests at 5', async () => {
    const bobDb = student('bob').firestore()
    const bReq = writeBatch(bobDb)
    bReq.set(doc(bobDb, 'teams', 't1', 'requests', 'bob'), {
      uid: 'bob',
      seatIndex: 1,
      note: 'I know React',
      status: 'pending',
      createdAt: Date.now()
    })
    bReq.update(doc(bobDb, 'users', 'bob'), {
      pendingTeamRequests: ['t1']
    })
    await assertSucceeds(bReq.commit())

    // 6th pending request fails
    const bTooMany = writeBatch(bobDb)
    bTooMany.set(doc(bobDb, 'teams', 't6', 'requests', 'bob'), {
      uid: 'bob',
      seatIndex: 1,
      note: '6th team',
      status: 'pending',
      createdAt: Date.now()
    })
    bTooMany.update(doc(bobDb, 'users', 'bob'), {
      pendingTeamRequests: ['t1', 't2', 't3', 't4', 't5', 't6']
    })
    await assertFails(bTooMany.commit())

    await assertFails(
      updateDoc(doc(bobDb, 'teams', 't1', 'requests', 'bob'), {
        status: 'accepted'
      })
    )
    await assertSucceeds(
      updateDoc(doc(student('alice').firestore(), 'teams', 't1', 'requests', 'bob'), {
        status: 'accepted'
      })
    )
  })

  it('keeps notifications under users/{uid}/notifications/{nid} owner-readable only', async () => {
    await assertSucceeds(
      setDoc(doc(student('bob').firestore(), 'users', 'alice', 'notifications', 'n1'), {
        uid: 'alice',
        kind: 'mention',
        title: 'Mentioned you',
        body: 'Hey @Alice',
        href: '/chats',
        read: false,
        createdAt: Date.now()
      })
    )
    await assertSucceeds(getDoc(doc(student('alice').firestore(), 'users', 'alice', 'notifications', 'n1')))
    await assertFails(getDoc(doc(student('bob').firestore(), 'users', 'alice', 'notifications', 'n1')))
  })
})
