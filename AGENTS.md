# Katta Agent Instructions

## Approved Product and UI Baseline (Every Agent)

The current working-tree application is the approved Katta product baseline. Do not treat an older commit, branch, spec, generated mockup, or a design skill's defaults as a replacement for this baseline. Read the actual current source before editing; preserve uncommitted user changes.

- Keep the **soft neo-brutalist UI**: warm cream surfaces, pastel lilac/mint/peach accents, ink outlines, crisp offset shadows, Anek fonts, rounded-square avatars and accessible controls. Preserve its light and dark themes and responsive phone/tablet/desktop layouts.
- Use **`public/vpp-logo.svg`** for the website brand marks and SVG favicon. Do not replace it with a plain text K, another logo, or generated artwork.
- Keep five primary navigation tabs: **Home, Talk, Post, Teams, Me**.
- Home uses a magnifying-glass **Find friends** shortcut instead of Stories. Do not reintroduce Stories UI.
- Talk has **Campus, Department, Friends**. Campus opens the shared all-campus chat directly; do not restore the old multi-channel campus browser.
- Teams focuses on **Find teams / My teams**, with optional filters kept secondary. Preserve improved Me activity/skills and the highlighted Developer Sahil card in Settings with the existing Instagram/GitHub links.
- Preserve the current install flow: native prompt directly from a user click when available; accurate Home Screen/browser instructions otherwise. Never claim a website can silently install itself on every device.
- Fix bugs with targeted edits. Do not redesign, restore an older UI, change providers, or undo current features unless the user explicitly requests that change. If a task or old document conflicts with this baseline, ask before changing the design.
- “Current/main version” means this approved product baseline, not permission to switch branches, merge, discard work, commit, force-push, or deploy. Perform those actions only when explicitly authorized.

## Main Branch and Single Active Design

- `main` is the canonical product branch. Start from current `origin/main`, not an old local branch, old `dist/`, generated preview or historical screenshot.
- The only approved active design is the soft neo-brutalist system in `src/styles/tokens.css` and `src/styles/refine.css`, imported after `global.css` and `responsive.css`. These base files support the same design; do not remove them as alternate themes.
- All brand marks and install icons must derive from `public/vpp-logo.svg`. Legacy favicon/icon URLs are compatibility copies of that artwork, not alternative logos.
- All platforms use browser web-app installation, including Android. Do not restore APK/EXE download actions. Open the native browser prompt directly from a click when available; otherwise show accurate Home Screen/desktop instructions. Keep any retained native packaging inactive, draft-only and gated; never enable the gate or push a release tag as part of a UI change.
- Never restore Stories, old text-K branding, glass/gradient redesigns or old navigation from historical branches. Do not delete recovery history or branches to enforce this rule.
- A preview must be rebuilt from this branch before review. Check Settings for version and confirm the loaded CSS includes `--neo-edge`; a stale preview is not the current design.

## Mandatory Pre-Push Verification (Every Agent)
Before pushing any commit to `main` (or deploying), every agent MUST verify all of the following:

1. **Production Build**: Run `npm run build` (`tsc --noEmit && vite build`) and confirm exit code `0`.
2. **PWA Auto-Detect 1-Click Download**:
   - Confirm `public/icons/icon-192.png`, `public/icons/icon-512.png`, and `public/icons/maskable-512.png` exist and are referenced in `vite.config.ts` (`manifest.icons`) and `dist/manifest.webmanifest`.
    - Confirm `src/lib/installPrompt.ts` is imported at the top of `src/main.tsx` so `beforeinstallprompt` is captured before React mounts, and `triggerNativeInstall()` triggers `prompt()` directly from a user click when supported.
   - Verify in the browser (local preview or live `https://www.vpp-katta.workers.dev/`) that:
     - `/manifest.webmanifest`, `/icons/icon-192.png`, and `/icons/icon-512.png` return HTTP 200 with zero installability errors.
      - `sw.js` registers and activates. Check native prompt availability in a supported browser; `beforeinstallprompt` is browser-controlled and is not guaranteed to fire on load or on every device.
      - Clicking **Install App** auto-detects the device and triggers the native install prompt directly when available, without delayed/effect-driven calls. Otherwise show accurate device instructions (including iPhone Share → Add to Home Screen and in-app browser guidance). Report physical-device checks as unverified unless actually performed.
3. **Only push to `main` after the above checks pass.**
