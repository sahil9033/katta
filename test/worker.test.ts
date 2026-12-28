import { describe, expect, it, vi } from 'vitest'
import { handleWorkerRequest, type Env } from '../workers/katta-worker'

const baseEnv: Env = {
  CLOUDINARY_CLOUD_NAME: 'demo-cloud',
  CLOUDINARY_API_KEY: 'key-123',
  CLOUDINARY_API_SECRET: 'secret-xyz',
  FIREBASE_PROJECT_ID: 'katta-test',
  FIREBASE_WEB_API_KEY: 'web-key',
  FCM_ACCESS_TOKEN: 'fcm-token',
  CLEANUP_SECRET: 'cleanup-secret'
}

describe('katta-worker security and contract tests', () => {
  it('rejects unauthenticated or non-college tokens on /api/cloudinary/sign', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ users: [{ localId: 'u1', email: 'u1@gmail.com', emailVerified: true }] }),
        { status: 200 }
      )
    )
    const req = new Request('https://worker.example/api/cloudinary/sign', {
      method: 'POST',
      headers: { Authorization: 'Bearer fake', 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder: 'katta/posters/u1' })
    })
    const res = await handleWorkerRequest(req, baseEnv, mockFetch)
    expect(res.status).toBe(401)
  })

  it('rejects signing another user folder and signs own verified @pvppcoe.ac.in folder', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          users: [{ localId: 'u1', email: 'u1@pvppcoe.ac.in', emailVerified: true }]
        }),
        { status: 200 }
      )
    )

    const badReq = new Request('https://worker.example/api/cloudinary/sign', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid', 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder: 'katta/posters/u2' })
    })
    expect((await handleWorkerRequest(badReq, baseEnv, mockFetch)).status).toBe(400)

    const okReq = new Request('https://worker.example/api/cloudinary/sign', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid', 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder: 'katta/posters/u1' })
    })
    const okRes = await handleWorkerRequest(okReq, baseEnv, mockFetch)
    expect(okRes.status).toBe(200)
    const json = (await okRes.json()) as { signature?: string; cloudName?: string }
    expect(json.cloudName).toBe('demo-cloud')
    expect(json.signature).toMatch(/^[a-f0-9]{40}$/)
  })

  it('restricts /api/push/send to mention, dm, and join_request only', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          users: [{ localId: 'u1', email: 'u1@pvppcoe.ac.in', emailVerified: true }]
        }),
        { status: 200 }
      )
    )

    const req = new Request('https://worker.example/api/push/send', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid', 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'promo_blast', fcmToken: 'tok', title: 'Hi' })
    })
    expect((await handleWorkerRequest(req, baseEnv, mockFetch)).status).toBe(400)
  })

  it('protects /api/stories/cleanup with CLEANUP_SECRET', async () => {
    const bad = new Request('https://worker.example/api/stories/cleanup', { method: 'POST' })
    expect((await handleWorkerRequest(bad, baseEnv)).status).toBe(401)

    const ok = new Request('https://worker.example/api/stories/cleanup', {
      method: 'POST',
      headers: { Authorization: 'Bearer cleanup-secret' }
    })
    expect((await handleWorkerRequest(ok, baseEnv)).status).toBe(200)
  })
})
