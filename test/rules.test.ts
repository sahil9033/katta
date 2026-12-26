// Rule attack tests for Katta. These prove that a normal student CANNOT:
//  - make themselves a moderator
//  - edit/approve someone else's post
//  - read another student's profile (email leak)
//  - forge a report's reporterId
//  - upload a non-image/non-PDF file to notes
//
// Run with:  npm run test:rules
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment
} from '@firebase/rules-unit-testing'
import { get, ref, set, update } from 'firebase/database'
import { ref as storageRef, uploadBytes } from 'firebase/storage'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

let env: RulesTestEnvironment

const student = (uid: string) =>
  env.authenticatedContext(uid, {
    email_verified: true,
    email: `${uid}@pvppcoe.ac.in`
  })

const profile = (isModerator: boolean) => ({
  name: 'Test',
  email: 'test@pvppcoe.ac.in',
  department: 'comp',
  year: 'fe',
  skills: [],
  photoURL: null,
  isModerator,
  onboardingComplete: true,
  createdAt: Date.now()
})

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'katta-rules-test',
    database: { rules: read('../database.rules.json') },
    storage: { rules: read('../storage.rules') }
  })
})

afterAll(async () => {
  await env.cleanup()
})

describe('users / moderator role', () => {
  beforeAll(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await set(ref(ctx.database(), 'users/alice'), profile(false))
      await set(ref(ctx.database(), 'users/bob'), profile(false))
    })
  })

  it('a student CANNOT promote themselves to moderator', async () => {
    await assertFails(set(ref(student('alice').database(), 'users/alice/isModerator'), true))
  })

  it('a student CANNOT read another student profile (email leak)', async () => {
    await assertFails(get(ref(student('bob').database(), 'users/alice')))
  })

  it('a student CAN read their own profile', async () => {
    await assertSucceeds(get(ref(student('alice').database(), 'users/alice')))
  })

  it('a student CAN save their own skills', async () => {
    await assertSucceeds(update(ref(student('alice').database(), 'users/alice'), { skills: ['cpp'] }))
  })
})

describe('posts ownership', () => {
  beforeAll(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await set(ref(ctx.database(), 'posts/alice-post'), {
        title: 'Hello',
        type: 'notice',
        organiserId: 'alice',
        status: 'pending',
        createdAt: Date.now()
      })
    })
  })

  it('a student CAN create a pending post of their own', async () => {
    await assertSucceeds(
      set(ref(student('bob').database(), 'posts/bob-post'), {
        title: 'Mine',
        type: 'notice',
        organiserId: 'bob',
        status: 'pending',
        createdAt: Date.now()
      })
    )
  })

  it('a student CANNOT create a post on behalf of someone else', async () => {
    await assertFails(
      set(ref(student('bob').database(), 'posts/forged'), {
        title: 'Fake',
        type: 'notice',
        organiserId: 'alice',
        status: 'pending',
        createdAt: Date.now()
      })
    )
  })

  it('a student CANNOT approve their own post', async () => {
    await assertFails(update(ref(student('alice').database(), 'posts/alice-post'), { status: 'approved' }))
  })

  it('a student CANNOT edit someone else post', async () => {
    await assertFails(update(ref(student('bob').database(), 'posts/alice-post'), { title: 'hacked' }))
  })

  it('a student CANNOT stealth-write an approved post into the feed', async () => {
    await assertFails(set(ref(student('bob').database(), 'feed/alice-post'), { title: 'x' }))
  })

  it('a student CAN read an approved post', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await update(ref(ctx.database(), 'posts/alice-post'), { status: 'approved' })
    })
    await assertSucceeds(get(ref(student('bob').database(), 'posts/alice-post')))
  })
})

describe('reports', () => {
  it('a student CANNOT forge reporterId', async () => {
    await assertFails(
      set(ref(student('alice').database(), 'reports/r1'), {
        targetType: 'post',
        targetId: 'x',
        reason: 'spam',
        reporterId: 'bob',
        createdAt: Date.now()
      })
    )
  })

  it('a student CAN file their own report', async () => {
    await assertSucceeds(
      set(ref(student('alice').database(), 'reports/r2'), {
        targetType: 'post',
        targetId: 'x',
        reason: 'spam',
        reporterId: 'alice',
        createdAt: Date.now()
      })
    )
  })
})

describe('storage', () => {
  it('a student CANNOT upload HTML to notes', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    await assertFails(
      uploadBytes(storageRef(student('alice').storage(), 'notes/alice/evil.html'), bytes, {
        contentType: 'text/html'
      })
    )
  })

  it('a student CAN upload an image to notes', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    await assertSucceeds(
      uploadBytes(storageRef(student('alice').storage(), 'notes/alice/page.png'), bytes, {
        contentType: 'image/png'
      })
    )
  })

  it('a student CANNOT upload into someone else folder', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    await assertFails(
      uploadBytes(storageRef(student('bob').storage(), 'posters/alice/steal.png'), bytes, {
        contentType: 'image/png'
      })
    )
  })
})
