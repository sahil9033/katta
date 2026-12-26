# Katta Agent Instructions

## Mandatory Pre-Push Verification (Every Agent)
Before pushing any commit to `main` (or deploying), every agent MUST verify all of the following:

1. **Production Build**: Run `npm run build` (`tsc --noEmit && vite build`) and confirm exit code `0`.
2. **PWA Auto-Detect 1-Click Download**:
   - Confirm `public/icons/icon-192.png`, `public/icons/icon-512.png`, and `public/icons/maskable-512.png` exist and are referenced in `vite.config.ts` (`manifest.icons`) and `dist/manifest.webmanifest`.
   - Confirm `src/lib/installPrompt.ts` is imported at the top of `src/main.tsx` so `beforeinstallprompt` is captured before React mounts, and `triggerNativeInstall()` triggers `prompt()` directly without showing a manual multi-step process.
   - Verify in the browser (local preview or live `https://www.vpp-katta.workers.dev/`) that:
     - `/manifest.webmanifest`, `/icons/icon-192.png`, and `/icons/icon-512.png` return HTTP 200 with zero installability errors.
     - `sw.js` registers and activates, and `beforeinstallprompt` fires on load.
     - Clicking **Download App** / **Download for &lt;Device&gt;** auto-detects the device and triggers the native install prompt directly without a manual platform picker or step-by-step process.
3. **Only push to `main` after the above checks pass.**
