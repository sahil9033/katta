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
- Frontend deployment is a separate, explicitly approved action: `npm run build`, then `npx cf deploy ./dist` using `cloudflare.config.ts`.
- Do not push `main`, force-push, deploy Firebase rules, or send notifications as part of an installer build.
- Deploy `workers/katta-worker.ts` separately after configuring its secrets and reviewing its permissions.

## Android, Windows and version-tag releases
The approved soft neo-brutalist UI remains unchanged. Android uses Capacitor with bundled web assets; Windows uses a sandboxed Electron application and an NSIS EXE installer. iPhone continues to use the PWA. Native apps hide PWA installation controls.

Local commands:
- `npm run native:check` validates package/version/signing configuration.
- `npm run native:test` checks native navigation and release policies.
- `npm run android:sync` builds the website and synchronizes the Android project.
- `npm run android:apk` requires JDK 21 and Android SDK 36. Without signing credentials it produces an unsigned, non-installable production artifact, not a release-ready APK.
- `npm run windows:exe` builds on Windows after the Electron runtime is downloaded. Unsigned installers may trigger Windows/SmartScreen warnings.

`.github/workflows/native-release.yml` builds on version tags such as `v1.1.0`. The tag must exactly match `package.json` version. Manual workflow runs upload build artifacts only. Draft release creation requires signed Android and Windows builds plus repository variable `KATTA_NATIVE_RELEASE_READY=true`, which must remain unset until native login, installation, upgrades, icons and security checks pass. Generated releases are drafts for review, not public updates. Keep the same Android signing key for all updates.

Configure GitHub Actions secrets securely:
- Firebase web build configuration: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
- Android: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- Optional Windows code signing: `WINDOWS_CSC_LINK`, `WINDOWS_CSC_KEY_PASSWORD`.
- Existing Worker/Cloudinary build variables only when used by the application. Never put server secrets in `VITE_*` variables.

Push WIP setup only to `v3`; do not create a version tag while release gates remain unresolved. After native acceptance checks and signing pass, enable the readiness variable and push a matching version tag. The workflow creates a draft with canonical `Katta-{version}-android.apk` and `Katta-{version}-windows.exe` assets. Publish that draft only after review. Do not replace existing release assets or reuse version tags.

### Update notices
Home shows a dismissible notice when GitHub reports a newer stable release than the bundled package version. Settings provides a persistent Updates & Downloads card and manual check. Links are validated against exact published assets from `sahil9033/katta`; missing installers are never advertised. GitHub API failures do not block the feed. Dismissal applies to one release version only.

Android/Windows users explicitly download and confirm installation of each update. No silent updater is configured. iPhone/PWA users reopen while online after a separate web deployment; a GitHub tag alone does not update Cloudflare.

### Remaining release gates
- Native Google popup sign-in is not supported by these wrappers yet. Configure and test system-browser/native OAuth before presenting native apps as production-ready. Email/password flows still require native Firebase integration testing.
- Test actual APK/EXE installation, upgrades, Firebase login, downloads and navigation on physical targets.
- In-app update banners are not OS notification-bar pushes. Background Android/iPhone notifications need separate opt-in permission, token registration, trusted delivery and provider credentials; they are not enabled by this workflow.
- This setup does not automatically push code, run a workflow, publish a release, deploy the website, or send alerts until those actions are authorized.
