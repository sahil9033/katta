# Katta v3 — BLOCKERS

Only genuine external configuration items that require production account secrets:

1. **Cloudflare Worker Secrets (for signed Cloudinary uploads, FCM push, and scheduled story cleanup)**
   - Code and local contract tests (`test/worker.test.ts`) are complete and passing.
   - Live Worker integration requires deploying `workers/katta-worker.ts` and setting secrets via `wrangler secret put`:
     - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
     - `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FCM_ACCESS_TOKEN`
     - `CLEANUP_SECRET`
   - Set `VITE_WORKER_URL` in `.env` / GitHub Actions secrets once deployed.
