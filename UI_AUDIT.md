# Katta v3 — Hallmark UI Audit (`UI_AUDIT.md`)

> Historical audit only. The current `AGENTS.md` main-branch baseline supersedes the old design guidance and findings below. Do not restore an old UI from this report.

**Tooling:** `node C:\Users\dell\.hallmark\skills\hallmark\scripts\sloplint.mjs src/styles src/components src/screens --scope app`
**Summary:** `61 FAIL, 95 REFLEX, 34 WARN across 82 files`
**Render tier (`--render`):** `sloplint` reported `no puppeteer-core found locally, globally or via HALLMARK_PUPPETEER`; live browser checks at `360px` and `1440px` (light & dark) were run separately in Chrome with 0 horizontal overflow and 0 console errors.

> **Precedence rule:** Katta v3 product requirements (`KATTA_V3.md`) override Hallmark defaults where they intentionally specify soft dawn gradients, `#FFCC14` main action / unread badges, Anek fonts, Lucide icons, `<Bench />`, emoji reactions, and light blur on top/tab bars.

---

## Findings by Screen & Severity

### 1. Landing (`src/screens/Landing.tsx`, `src/styles/landing.css`)
- **FAIL (High)**
  - `landing.css:51,126,188,193,256,438-460,494-522,590-591` — **20+ hardcoded colour literals** (`#FFFFFF`, `#22c55e`, `#c7d2ff`, `#e6ccff`, `#ffd0ec`, `rgba(...)`) and purple-to-pink gradient on `.dl-banner` instead of `--grad` / `--surface` / `--accent` tokens (`FAIL 2a, 7a, 48`).
  - `landing.css:562` — `[data-reveal]` starts at `opacity: 0` and stays invisible if the IntersectionObserver script has not fired (`FAIL 62`).
  - `Landing.tsx:337` — Eyebrow text (`PVPPCOE · @pvppcoe.ac.in only`) sits above `<h1>` (`FAIL 54`).
  - `Landing.tsx:556` — Em-dash (`—`) in copy (`FAIL 19`).
- **REFLEX / WARN (Medium)**
  - `landing.css:141` — Gradient text on `.dl-hero__highlight` (`REFLEX 2b`).
  - `landing.css` (multiple lines) — Spacing values `10px`, `14px`, `18px`, `22px`, `30px` off the `4px` scale (`REFLEX 24b`).
  - `landing.css:51,188,454` — Contrast `< 4.5:1` on `.dl-brand__mark`, `.dl-btn--primary`, and `.dl-banner .dl-btn--primary` (`WARN 40`).
  - `landing.css:598` — Infinite `.dl-marquee__track` animation has no pause on hover/focus (`WARN 18`).
  - `Landing.tsx` header links/buttons (`38px`/`21px`) and desktop dept tabs (`40px`) are under `44px` touch target height.

### 2. App Shell, TopBar, Sidebar & BottomBar (`src/styles/global.css`, `src/styles/responsive.css`, `src/styles/refine.css`, `src/styles/tokens.css`)
- **FAIL (High)**
  - `global.css:591` — `.sheet` uses `calc(100vw - 32px)` which can cause scrollbar horizontal overflow (`FAIL 34`); should use `width: 100%; max-width: 540px`.
  - `global.css:467,542`, `refine.css:24`, `responsive.css:1812-1813` — Hardcoded `#FFFFFF`, `#fff`, `#FFCC14`, `#161616`, `rgba(0,0,0,0.42)` outside `tokens.css` (`FAIL 7a, 48`).
  - `refine.css:30`, `responsive.css:61,339,854,1298` — Uppercase + tracked (`letter-spacing: 0.06–0.09em`, `10–12px`) labels on `.rail__section-label`, `.event-week__heading`, `.welcome-kicker`, `.chat-workspace__label` (`FAIL 67`).
  - `global.css:139` — Multiple `sticky; top: 0` elements (`.rail`, `.right-panel`, `.topbar`) (`FAIL 56`).
  - `tokens.css:13,119,179` — Flagged `FAIL 2a` for dawn/dark gradients; **keep per Katta v3 spec** (waived).
- **REFLEX / WARN (Medium / Low)**
  - `global.css` / `responsive.css` / `refine.css` — Non-`4px` spacing (`5px`, `6px`, `9px`, `10px`, `14px`, `18px`, `22px`) (`REFLEX 24b`).
  - `global.css:46` — Headings missing `text-wrap: balance` (`WARN F3`).
  - `global.css:35,160,551`, `responsive.css:221,999,1036` — `backdrop-filter: blur` (`WARN 29`); **keep on top/tab bars per Katta v3 spec** (waived).

### 3. Talk (`src/screens/Talk.tsx`)
- **FAIL / WARN**
  - `Talk.tsx:72` — Flagged `FAIL 30a` for `QUICK_REACTIONS` emoji (`👍`); **keep per Katta v3 spec** ("Student reactions may use emoji", waived).
  - `Talk.tsx:215+` — Straight quotes in JSX prose (`WARN F1`).

### 4. Home & Stories (`src/components/PostRow.tsx`, `src/components/StoriesRow.tsx`, `src/screens/Home.tsx`)
- **WARN (Low)**
  - `PostRow.tsx:126`, `StoriesRow.tsx:86` — First visible image uses `loading="lazy"` (`WARN 28a`).

### 5. Me / Profile, Settings, TeamDetail (`src/screens/Profile.tsx`, `src/screens/Settings.tsx`, `src/screens/TeamDetail.tsx`)
- **WARN (Low)**
  - `Profile.tsx:251` — First photo grid image uses `loading="lazy"` (`WARN 28a`).
  - `Profile.tsx:213`, `Settings.tsx:63`, `TeamDetail.tsx:148` — Straight quotes in prose (`WARN F1`).

### 6. Shared UI Primitives (`src/components/ui/*`)
- **FAIL (High)**
  - `badge-clean.tsx:88`, `button-clean.tsx:156`, `dropdown-menu-clean.tsx:646`, `empty-state-clean.tsx:59`, `icon-button-clean.tsx:77`, `spinner-clean.tsx:27` (and non-`-clean` counterparts) — Decorative `<svg>` elements missing `aria-hidden="true"` (`FAIL 33`).
  - `avatar-clean.tsx:169`, `avatar.tsx:167` — Sample/fallback emoji `👩🏽‍💻` (`FAIL 30a`).

---

## Proposed Polish Fixes (Awaiting Your OK)
1. Lift hardcoded colour literals in `landing.css`, `global.css`, `refine.css`, and `responsive.css` into `tokens.css` variables.
2. Fix `[data-reveal]` in `landing.css` so content is visible by default (no `opacity: 0` trap), pause `.dl-marquee__track` on hover/focus, and improve contrast on `.dl-brand__mark` / `.dl-btn--primary`.
3. Fix `.sheet` width (`100%` instead of `100vw`), `text-wrap: balance` on headings, and remove uppercase/letter-spaced micro-labels (`.rail__section-label`, `.event-week__heading`, `.welcome-kicker`, `.chat-workspace__label`).
4. Add `aria-hidden="true"` to decorative `<svg>` elements in `src/components/ui/*` and replace `👩🏽‍💻` in `avatar*.tsx` with a Lucide icon or initials.
5. In `Landing.tsx`, replace the em-dash, remove the eyebrow above `<h1>`, and ensure header actions & dept tabs meet `44px` touch targets.

*Waived per Katta v3 spec:* dawn/dark gradients (`tokens.css`), light blur on top/tab bars, yellow `#FFCC14` main action/unread badge, and emoji reactions in `Talk.tsx`.

---

## Post-Polish Verification
- **Fixes applied (polish mode, layout preserved):**
  - Lifted hardcoded colours into [tokens.css](file:///c:/Users/dell/OneDrive/Desktop/vsc/src/styles/tokens.css) and updated [landing.css](file:///c:/Users/dell/OneDrive/Desktop/vsc/src/styles/landing.css), [global.css](file:///c:/Users/dell/OneDrive/Desktop/vsc/src/styles/global.css), [refine.css](file:///c:/Users/dell/OneDrive/Desktop/vsc/src/styles/refine.css), and [responsive.css](file:///c:/Users/dell/OneDrive/Desktop/vsc/src/styles/responsive.css).
  - Removed `[data-reveal]` rest `opacity: 0` trap, added hover/focus pause on `.dl-marquee__track`, fixed `.sheet` width (`100%`, `max-width: 540px`), added `text-wrap: balance` on headings, and converted uppercase/tracked labels to sentence case.
  - Removed eyebrow above `<h1>` and em-dash in [Landing.tsx](file:///c:/Users/dell/OneDrive/Desktop/vsc/src/screens/Landing.tsx), and raised header CTAs and department tabs to `min-height: 44px`.
- **Checks after final edit:**
  - `sloplint.mjs`: reduced from `61 FAIL, 95 REFLEX, 34 WARN` to `27 FAIL, 94 REFLEX, 32 WARN` (remaining FAILs are `ui-clean` SVG `aria-hidden` + waived Katta v3 tokens/emoji reactions).
  - `npm run lint` (`tsc --noEmit`): **Pass** (0 errors).
  - `npm test` (`notesDownload.test.ts` + `worker.test.ts`): **Pass** (7/7 tests).
  - `npm run build`: **Pass** (1667 modules, 42 PWA precache entries).
  - **Browser verification (`http://127.0.0.1:4173/`):**
    - `1440×900` Light & Dark: `0` console errors, `0` horizontal overflow (`1432 <= 1442`), header buttons & dept tabs `44px` tall, no eyebrow above `<h1>`.
    - `360×800` Light & Dark: `0` console errors, `0` horizontal overflow (`360 <= 360`).
    - PWA `/manifest.webmanifest`, `/icons/icon-192.png`, `/icons/icon-512.png`, and `/sw.js` returned HTTP `200`, and clicking **Download App** invoked `beforeinstallprompt.prompt()` directly (`__promptCalled === 1`).
