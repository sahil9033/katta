# Katta v3 — PLAN

Status: **awaiting OK before any code is written.** This is the "First run only" step from the build brief.
Sources: `Katta v3 product requirements.docx` (authoritative product spec) + the pasted `Katta v3 build brief` (operational loop). Branch: `v3`.

## 0. Where the repo stands today (v2)

Verified by reading the code, not assumed:

- **Stack**: React 19 + Vite 5 + TypeScript, `vite-plugin-pwa`, Firebase, Cloudflare Pages (`wrangler.jsonc`, `functions/`). Deploy script targets `cf deploy ./dist`.
- **Backend**: **Already on Firestore** (`src/firebase.ts` uses `initializeFirestore` + persistent local cache; `src/lib/firestore.ts` is 891 lines of Firestore calls). The brief's "move RTDB → Firestore" is effectively done; only leftover `databaseURL` in config + `scripts/migrate-rtdb-to-firestore.ts` remain. **Decision needed:** keep migration script as archive, then drop RTDB config in Phase 1.
- **Security rules** (`firestore.rules`, 189 lines): already enforce verified `@pvppcoe.ac.in` email on read/write, a 60s post rate-limit, moderator gate, teams/requests, friendships, chats (public rooms `campus_all` / `dept_*`), reports. **Missing for v3**: 3s message rate-limit, spaces/channels rules, stories, mute enforcement, "3 reports → hidden", team-*space* privacy (team list is public today, but v3 wants team spaces private).
- **Data model** (`src/data/types.ts`): flat — one `posts` collection with a `type` field (post/doubt/event/team/notes/notice), one `chats` collection with `type` (dm/team/campus/dept). v3 restructures to **spaces → channels → messages/threads** + a separate photo-feed `posts` + `stories`.
- **Screens**: Home (feed w/ dept+type filters), FindPeople (find/teams/search), Chats, CreatePost, PostDetail, Profile, Settings, About, Moderation, Landing, Login, SignUp, VerifyEmail, Onboarding.
- **Tabs today**: Home / Find / Chat / Events / Notes (`BottomBar`, `Sidebar`). v3 tabs: **Home / Talk / Post / Teams / Me**, notifications at top of Home.
- **Design**: `ui-clean` primitives are fully themed through `--aui-*` tokens (card/button/badge/segmented/icon-button). Fonts are Inter; avatars are circles; cards 20px; primary buttons were solid indigo (a dead `.ui-btnc` selector meant the intended gradient never applied).
- **Prior work on this branch (uncommitted)**: a "Discord + Apple gradient" pass I made earlier (`tokens.css`, `refine.css`, `landing.css`, `global.css`, class-name bugfix). It is **directionally right (gradients, iOS motion, glass bars) but conflicts with the v3 spec** — see §3. It will be re-aimed, not kept as-is.

## 1. KEEP vs REPLACE

| Area | Keep | Replace / add |
|---|---|---|
| Stack & tooling | React/Vite/TS/PWA, Firebase Auth, Firestore, Cloudflare, vitest rules tests | — |
| Auth & onboarding | College-email verify, onboarding, install flow, in-app-browser warning | Re-skin to v3 tokens; keep logic |
| Design system | `ui-clean` primitives + `--aui-*` theming approach | New token set (yellow CTA, dawn gradient, Anek, square avatars, 16px cards, blur on bars only) |
| App shell | Responsive grid idea | 5 tabs (Home/Talk/Post/Teams/Me), notifications top of Home, **no server rail** |
| Photo feed | `PostRow`, like/comment/save/share/report, audience campus/dept | Home = photo feed only (15/page newest-first); stories row; images via Cloudinary |
| Team finder + `<Bench>` | Whole feature, seats/requests/limits, Share-to-WhatsApp | Move under "Teams" tab; Bench stays teams-only |
| Friends + DMs | friendships, dm chats, block/report | Gate DMs behind accepted friends; add last-10 attach on DM report |
| Group talk | `chats` flat model | New **spaces/channels** model (Campus/Department/Friends switch); Doubts/Notes/Events as threads |
| Moderation | moderator docs, notices, pin, delete | Add mute (1h/24h/7d), event approval, per-channel rules |
| RTDB leftovers | — | Drop `databaseURL` + archive migration script after data confirmed |

## 2. v3 data model (target)

```
users/{uid}, private/{uid}
users/{uid}/reads/{cid}, users/{uid}/blocked/{uid}, users/{uid}/saved/{postId}
spaces/{sid}                              type: campus | dept | event | team ; members for private
spaces/{sid}/channels/{cid}               name, type, lastMessageAt
channels/{cid}/messages/{mid}             author, text, image, replyTo, reactions, reportCount, pinned
channels/{cid}/threads/{tid}              doubts / notes / events (+ replies, acceptedAnswerId)
posts/{id} (+ replies, likes, saves)      photo feed
stories/{id}                              one photo, hidden >24h, Worker deletes file
teams/{id}, teams/{id}/requests/{uid}
friendships/{uidA_uidB}, chats/{id}/messages/{mid}
reports/{targetId_uid}, moderators/{uid}
notifications/{uid}/{id}                  mentions, replies, join/friend requests
```
Reconcile with existing `posts`+`chats`: Phase 1 defines the canonical shape and a one-time migration mapping (old `type` → channel/thread; old campus/dept `chats` → channels). Migration runs once, old data retained until you confirm.

## 3. Design tokens — v3 spec (authoritative, supersedes prior pass)

- **Light**: gradient "dawn" `#FFF1C2 → #FFE1EC → #E3E9FF`; surface `#FFFFFF`; page `#F4F3F8`; ink `#161618`; muted `#5C5C66`.
- **Dark**: gradient `#2B2540 → #1D2438 → #15171D`; surface `#1C1C1E`; page `#101012`; ink `#F2F2F4`; muted `#A8A8B2`.
- **Main action = yellow `#FFCC14` with `#161616` text** (only one per screen). This **replaces** my earlier gradient/indigo primary buttons.
- Gradients sit **behind headers and cards**; message text stays on a solid surface.
- Dept colours unchanged (light/dark pairs already in `constants.ts`); dept header = 18% tint fading into surface.
- **Type**: Anek Latin + Anek Devanagari (add `@fontsource/anek-latin` + `anek-devanagari`). Title 28 / body 16 / secondary 13.
- **Shape**: cards & sheets 16px, buttons 12px, avatars + space icons **rounded squares**. Light blur on top + tab bars only.
- Icons Lucide 2px, no emoji-as-icons (emoji allowed only as reactions). Motion 250ms, respect reduce-motion.
- **No server rail.** Do not copy Discord/Instagram/Apple branding — own name/icons/art.

Consequences for the prior uncommitted pass: keep motion/easing, glass bars, card shadow, hover-lift, thin scrollbars; **revert** yellow→gradient button rule, circle-avatar assumption, 20px card radius, indigo brand ramp, and the Discord left-pill (nav stays a plain section list). I'll fold the good parts into the v3 token set rather than leave two competing themes.

## 4. Phases & tasks (each task ships code + rules + tests together; then run checks)

Checks every task: `npm run build` (tsc), lint, unit tests, `npm run test:rules` (emulator), then browser at **360px & 1440px, light & dark**, screenshots saved, commit on `v3` with evidence in `PROGRESS.md`.

**Phase 1 — Tokens, shell, five tabs, college-email rules**
- 1.1 Replace `tokens.css` with v3 palette; add Anek fonts; square avatars; 16px cards; blur on bars only. Re-aim `refine.css`/`landing.css` to v3 (yellow CTA, dawn gradient). Remove indigo ramp.
- 1.2 Shell: 5 tabs Home/Talk/Post/Teams/Me; notifications strip at top of Home; no server rail; responsive 1-col / list+content / 260+content+280.
- 1.3 `Ctrl+K` jump, `/` search on desktop.
- 1.4 Define canonical v3 types (spaces/channels/messages/threads/stories/notifications) in `types.ts`; write the spaces/channels **security rules** + emulator tests; college-email enforcement regression tests.
- 1.5 One-time RTDB leftovers cleanup (drop `databaseURL`, archive migration script) — **pending your OK to touch config**.

**Phase 2 — Photo feed, posting, comments, report, moderator queue**
- 2.1 Home feed (newest-first, 15/page, cache), like/comment/save/share/report.
- 2.2 Post composer (text / one photo / both), audience All-campus vs My-department.
- 2.3 Cloudinary image pipeline (Worker signs uploads after Firebase login; ~1280px/200KB + thumbnails). **Needs Cloudinary account (outside service) → ask first.**
- 2.4 Report → 3 reports hides item; moderator queue screen. Rules + tests.

**Phase 3 — Campus & department channels (Talk) + safety**
- 3.1 Spaces/channels data wiring; Campus switch (Campus chat, Doubts, Events & notices, Open team seats, Lost & found), Department switch (chat, Doubts, Notes, Notices + other-dept list).
- 3.2 Messages: text, image, link, reply, reaction, @mention, pin; load 30, cache.
- 3.3 Rate-limit **one message / 3s** (rules + client), delete, **mute** 1h/24h/7d enforcement. Rules + tests.

**Phase 4 — Doubts, notes, notices, events**
- 4.1 Doubts threads (open/solved, accepted answer). 4.2 Notes (title/subject/year/sem/Drive link, filters). 4.3 Notices (pinned, read-only, moderators). 4.4 Events (date, last-reg, link, poster; submit→moderator approve; live after approval). Rules + tests.

**Phase 5 — Profiles, team finder, team spaces**
- 5.1 Me/profile: name, dept, year, ≥3 skills, open-to-team, photo grid, counts. Search + filters + suggestions-with-reason.
- 5.2 Teams tab: Open seats / Events / People / My teams; filters; Bench; 2–8 seats; ≤5 pending; close when full/past date; Share-to-WhatsApp; SIH preset.
- 5.3 Accepting a request creates/joins a **private team space** (Chat, Links, Tasks) — non-members cannot read (rules + tests).

**Phase 6 — Friends & direct messages**
- 6.1 Friend requests accept/decline/remove/block; policy anyone/dept/nobody.
- 6.2 DMs only between accepted friends (rules + test: stranger cannot DM). DM report attaches last 10 messages with on-screen notice.

**Phase 7 — Stories, notifications, push**
- 7.1 Stories (one photo, hidden >24h) + Cloudflare Worker deletes file. Rules + test.
- 7.2 Notifications list (mentions, replies, join/friend requests).
- 7.3 FCM push via Worker for mentions/DMs/join-requests only; iOS needs installed app. **Needs FCM keys/service → ask first.**

**Phase 8 — Install, offline, a11y, seed**
- 8.1 Install flow (Android `beforeinstallprompt`, iPhone steps, desktop none, 7-day cooldown, in-app-browser warning).
- 8.2 Offline shell, accessibility pass (contrast on gradients, 44px targets, focus).
- 8.3 `scripts/seed.ts` sample data (never shipped as real users). README rewrite.

## 5. Definition of done (tracked in PROGRESS.md)
- [ ] tsc, lint, build, unit + rules tests all pass
- [ ] Non-college / unverified account reads nothing
- [ ] Stranger cannot send a DM
- [ ] Non-member cannot read a team space
- [ ] 2nd message within 3s rejected
- [ ] Post with 3 reports hidden
- [ ] Story older than 24h not visible
- [ ] Two departments form a team and chat
- [ ] Android→Install, iPhone→steps, desktop→no popup
- [ ] Every empty state has one action
- [ ] 360px & 1440px, light & dark, readable contrast
- [ ] README covers setup, env vars, moderators, deploy
- [ ] BLOCKERS.md empty or only items needing you

## 6. Things that need your decision before/while building
1. **OK to start Phase 1** after this plan.
2. **Outside services** (brief says ask first): Cloudinary account (Phase 2), FCM/service-account + Worker secrets (Phase 7). I will not add secrets or paid plans without you.
3. **Open questions from the doc**: do all first-years have a college email? who are the department moderators + admin? is there a payment card if usage passes free limits?
4. **Data migration**: run once and keep old RTDB/Firestore data until you confirm — confirm scope/timing.
5. **SIH preset** guidelines — you asked to re-check current rules before launch.

## 7. Guardrails I'll follow
- No push to `main`, no deploy, no live-data delete/migrate, no paid plan, no new secrets/services without asking. Never commit keys.
- Never skip/weak/delete a test or rule to pass a check. No task marked done without evidence. Report anything untested.
- Loop limit: 3 failed attempts on one problem → log in `BLOCKERS.md`, move on.
