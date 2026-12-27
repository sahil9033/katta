# Katta v3

Unofficial campus community PWA for **PVPPCOE, Mumbai** (`@pvppcoe.ac.in` verified students only).

## Features
- **Home**: Photo feed (newest first, 15 per page), 24-hour stories, notifications strip, All campus / My department filtering, like, comment, save, share, and 3-report auto-hide.
- **Talk**: Switch between **Campus** (`Campus chat`, `Doubts`, `Events and notices`, `Open team seats`, `Lost and found`), **Department** (`Department chat`, `Doubts`, `Notes`, `Notices`), and **Friends** (accepted-friend DMs & team chats). Supports replies, reactions, `@mentions`, pins, 30-message pagination, mute, and 3s message rate limit.
- **Post**: Photo/text posts, Doubts (with author-selected accepted answer), Notes (Google Drive links by year/semester), Events (moderator-approved), Teams (2–8 seats + SIH preset), and Notices (moderator-only).
- **Teams**: `Open seats`, `Events`, `People`, `My teams` with filters, signature `<Bench />`, 5-pending-request cap, private team space (`Chat`, `Links`, `Tasks`, `Members`), and WhatsApp sharing.
- **Me**: Profile, skills (≥3), open-to-team toggle, 3-column photo grid, friend request policy (`anyone`, `dept`, `nobody`), block/report, theme (`light` default, `dark`, `system`), and privacy notices.

## Local Setup
1. Install Node.js 20+ (and JDK 11+ for Firebase Emulator rules tests).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in your Firebase Web App config (`VITE_FIREBASE_*`).
4. Run locally:
   ```bash
   npm run dev
   ```

## Environment Variables
### Frontend (`.env` / GitHub Actions Secrets)
| Variable | Purpose |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | FCM sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID |
| `VITE_WORKER_URL` | Optional Cloudflare Worker URL for signed Cloudinary uploads & push |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name (if using unsigned preset) |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | Cloudinary unsigned preset (dev/fallback) |

### Cloudflare Worker Secrets (`workers/katta-worker.ts`)
Never expose these in `VITE_*` variables:
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FCM_ACCESS_TOKEN`
- `CLEANUP_SECRET`

## Firebase, Roles & Security Rules
- Only verified `@pvppcoe.ac.in` accounts can read or write any data (`firestore.rules`).
- Roles:
  - **Student**: default verified account.
  - **Moderator** (`moderators/{uid}`): approve events, publish notices, pin/delete messages, mute users (`1h`, `24h`, `7d`), resolve reports.
  - **Admin** (`admins/{uid}`): appoint moderators, manage spaces, delete accounts.
  - **Team owner**: accept/decline seat requests, remove members, transfer ownership.
- Deploy Firestore rules & indexes:
  ```bash
  npm run deploy:rules
  ```

## Tests & Verification
```bash
npm run lint         # TypeScript check (tsc --noEmit)
npm test             # Unit & Worker contract tests (Vitest)
npm run test:rules   # Firestore security rules suite (Firebase Emulator + JDK)
npm run build        # Production build + PWA service worker & manifest
```

## Seeding & Migration
- **Sample seed data** (emulator/dev only — never ship fake users/posts to production):
  ```bash
  npm run seed
  ```
- **One-time RTDB → Firestore user migration** (retains RTDB data):
  ```bash
  npm run migrate:rtdb
  ```

## Deployment
- Push to `main` (or run `npm run deploy`) to build and deploy static assets to Cloudflare Workers (`wrangler.jsonc`).
- Deploy `workers/katta-worker.ts` separately with `wrangler deploy workers/katta-worker.ts` after setting Worker secrets.
