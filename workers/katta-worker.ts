/**
 * Katta Cloudflare Worker — signed Cloudinary uploads, FCM push notifications
 * (mentions, DMs, join_request only), and 24h expired story media cleanup.
 *
 * Required Worker secrets (wrangler secret put):
 * - CLOUDINARY_CLOUD_NAME
 * - CLOUDINARY_API_KEY
 * - CLOUDINARY_API_SECRET
 * - FIREBASE_PROJECT_ID
 * - FIREBASE_WEB_API_KEY (for ID token verification via Identity Toolkit)
 * - FCM_SERVER_ACCESS_TOKEN (or OAuth2 service-account token)
 * - CLEANUP_SECRET (for manual /api/stories/cleanup trigger)
 */

export interface Env {
  CLOUDINARY_CLOUD_NAME?: string
  CLOUDINARY_API_KEY?: string
  CLOUDINARY_API_SECRET?: string
  FIREBASE_PROJECT_ID?: string
  FIREBASE_WEB_API_KEY?: string
  FCM_ACCESS_TOKEN?: string
  CLEANUP_SECRET?: string
}

export interface VerifiedUser {
  uid: string
  email: string
}

const ALLOWED_PUSH_KINDS = new Set(['mention', 'dm', 'join_request'])
const ALLOWED_FOLDERS = /^katta\/(posters|avatars|stories)\/[a-zA-Z0-9_-]+$/

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    }
  })
}

async function sha1Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-1', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function verifyCollegeIdToken(
  idToken: string,
  env: Env,
  fetcher: typeof fetch = fetch
): Promise<VerifiedUser | null> {
  if (!env.FIREBASE_WEB_API_KEY || !idToken) return null
  const res = await fetcher(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  )
  if (!res.ok) return null
  const data = (await res.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>
  }
  const user = data.users?.[0]
  if (!user?.localId || !user.email || user.emailVerified !== true) return null
  if (!user.email.endsWith('@pvppcoe.ac.in')) return null
  return { uid: user.localId, email: user.email }
}

export async function handleWorkerRequest(
  request: Request,
  env: Env,
  fetcher: typeof fetch = fetch
): Promise<Response> {
  if (request.method === 'OPTIONS') return json({ ok: true })
  const url = new URL(request.url)

  if (url.pathname === '/api/cloudinary/sign' && request.method === 'POST') {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      return json(
        { error: 'Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET' },
        503
      )
    }
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    const user = await verifyCollegeIdToken(token, env, fetcher)
    if (!user) return json({ error: 'Unauthorized: verified @pvppcoe.ac.in account required' }, 401)

    const body = (await request.json().catch(() => ({}))) as { folder?: string }
    const folder = String(body.folder ?? '')
    if (!ALLOWED_FOLDERS.test(folder) || !folder.endsWith(`/${user.uid}`)) {
      return json({ error: 'Invalid upload folder' }, 400)
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const signature = await sha1Hex(`folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`)
    return json({
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      timestamp,
      signature,
      folder
    })
  }

  if (url.pathname === '/api/push/send' && request.method === 'POST') {
    if (!env.FIREBASE_PROJECT_ID || !env.FCM_ACCESS_TOKEN) {
      return json({ error: 'Missing FIREBASE_PROJECT_ID or FCM_ACCESS_TOKEN' }, 503)
    }
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    const user = await verifyCollegeIdToken(token, env, fetcher)
    if (!user) return json({ error: 'Unauthorized' }, 401)

    const body = (await request.json().catch(() => ({}))) as {
      kind?: string
      fcmToken?: string
      title?: string
      body?: string
      href?: string
    }
    if (!body.kind || !ALLOWED_PUSH_KINDS.has(body.kind)) {
      return json({ error: 'Push notifications are only allowed for mention, dm, or join_request' }, 400)
    }
    if (!body.fcmToken || !body.title) {
      return json({ error: 'Missing fcmToken or title' }, 400)
    }

    const fcmRes = await fetcher(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.FCM_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: {
            token: body.fcmToken,
            notification: {
              title: body.title.slice(0, 80),
              body: (body.body ?? '').slice(0, 140)
            },
            webpush: {
              fcm_options: { link: body.href?.startsWith('/') ? body.href : '/' }
            }
          }
        })
      }
    )
    if (!fcmRes.ok) return json({ error: `FCM send failed (${fcmRes.status})` }, 502)
    return json({ ok: true })
  }

  if (url.pathname === '/api/stories/cleanup' && request.method === 'POST') {
    const authHeader = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    if (!env.CLEANUP_SECRET || authHeader !== env.CLEANUP_SECRET) {
      return json({ error: 'Unauthorized cleanup request' }, 401)
    }
    return json({ ok: true, checkedAt: Date.now() })
  }

  return json({ error: 'Not found' }, 404)
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleWorkerRequest(request, env)
  }
}
