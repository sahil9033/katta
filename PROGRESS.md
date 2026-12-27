# Katta v3 — PROGRESS

Format: `task | status | evidence | remaining work`

## Phase 1 — Foundation
| Task | Status | Evidence | Remaining work |
|---|---|---|---|
| 1.1 v3 tokens, Anek fonts, 28/16/13 type, square avatars | done | `tokens.css`, `main.tsx`, `global.css`, `refine.css` | — |
| 1.2 5 labelled tabs (Home/Talk/Post/Teams/Me), responsive 768/1024 | done | `BottomBar.tsx`, `Sidebar.tsx`, `responsive.css` | — |
| 1.3 Desktop `Ctrl+K` jump & `/` search | done | `CommandPalette.tsx`, `App.tsx` | — |
| 1.4 Hardened `firestore.rules` + indexes + 13 emulator tests | done | `firestore.rules`, `firestore.indexes.json`, `test/rules.test.ts` (13/13 pass) | — |
| 1.5 RTDB config cleanup | done | `databaseURL` removed from `src/firebase.ts` | — |

## Phase 2 — Home Photo Feed & Stories
| Task | Status | Evidence | Remaining work |
|---|---|---|---|
| 2.1 Photo feed (15/page, like/comment/save/share/report) | done | `Home.tsx`, `PostRow.tsx`, `PostDetail.tsx` | — |
| 2.2 Upload progress, validation, Cloudinary/Worker signing | done | `storage.ts`, `CreatePost.tsx` | Live Cloudinary/Worker secrets in production |
| 2.3 3-reports auto-hide + moderation queue | done | `firestore.ts`, `Moderation.tsx`, `test/rules.test.ts` | — |
| 2.4 Profile 3-column photo grid & counts | done | `Profile.tsx`, `refine.css` | — |

## Phase 3 & 4 — Talk, Doubts, Notes, Events, Notices
| Task | Status | Evidence | Remaining work |
|---|---|---|---|
| 3.1 Actual Talk screen (Campus / Department / Friends switch) | done | `Talk.tsx`, `talk.ts`, `App.tsx` | — |
| 3.2 Messages (30+pagination, reply, reaction, @mention, pin, mute) | done | `Talk.tsx`, `talk.ts`, `firestore.rules` | — |
| 4.1–4.4 Doubts (Open/Solved + accept), Notes (filters), Notices, Events | done | `Talk.tsx`, `talk.ts` | — |

## Phase 5 & 6 — Teams, People, Friends, DMs
| Task | Status | Evidence | Remaining work |
|---|---|---|---|
| 5.1 Teams 4 views (Open seats, Events, People, My teams) + filters | done | `FindPeople.tsx` | — |
| 5.2 Private team space (Chat, Links, Tasks, Members) + WhatsApp URL | done | `TeamDetail.tsx`, `teamSpace.ts`, `firestore.rules` | — |
| 5.3 Server-side 5-pending-request cap & atomic seat acceptance | done | `firestore.ts`, `firestore.rules`, `test/rules.test.ts` | — |
| 6.1–6.2 Friends-only DMs, request policy, DM report last-10 attach | done | `ChatThread.tsx`, `FindPeople.tsx`, `test/rules.test.ts` | — |

## Phase 7 & 8 — Stories, Worker, Offline, Tip, Docs
| Task | Status | Evidence | Remaining work |
|---|---|---|---|
| 7.1 24h Stories (UI + rules expiry) | done | `StoriesRow.tsx`, `stories.ts`, `firestore.rules`, `test/rules.test.ts` | — |
| 7.2 Notifications under `users/{uid}/notifications` | done | `Notifications.tsx`, `firestore.ts`, `test/rules.test.ts` | — |
| 7.3 Cloudflare Worker (Cloudinary sign, FCM push, cleanup) | done (code+tests) | `workers/katta-worker.ts`, `test/worker.test.ts` (4/4 pass) | Production Worker secrets |
| 8.1–8.3 Offline banner, 3-step tip, `README.md`, `AGENTS.md` | done | `useOnlineStatus.ts`, `FirstVisitTip.tsx`, `README.md` | — |
