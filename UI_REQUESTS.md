# UI Requests for `src/data`

Per the UI rules ("Never call Firebase directly. If `src/data` lacks something, add it to `UI_REQUESTS.md`"):

1. **`src/data` currently only exports constants (`src/data/constants.ts`) and TypeScript types (`src/data/types.ts`).**
   - Data fetching/mutations for users, friendships, chats, channels, threads, posts, teams, and stories currently live in `src/lib/firestore.ts`, `src/lib/talk.ts`, `src/lib/stories.ts`, and `src/lib/teamSpace.ts`.
   - Requested `src/data` exports (if you want a strict `src/data` facade):
     - `listUsers()`
     - `subscribeFriendships(uid, cb)`
     - `sendFriendRequest(me, other, note?)`
     - `respondFriendRequest(pairId, accept)`
