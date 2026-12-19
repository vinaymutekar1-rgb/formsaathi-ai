# FormSaathi AI — Firestore Security Specification

## 1. Data Invariants
- Every `/users/{userId}` profile document belongs exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile.
- `cloudSyncConsent` MUST start as `false` on account creation so no guest or user metadata is synced without explicit opt-in.
- `/users/{userId}/activities/{activityId}` stores ONLY safe metadata (titles, stages, progress, counts, timestamps) — NEVER raw uploaded PDFs, images, extracted text, form answers, passwords, or API keys.
- `/users/{userId}/sessions/{sessionId}` stores ONLY lightweight browser/device labels and revocation flags belonging strictly to `userId`.
- All IDs must match `^[a-zA-Z0-9_\-]+$` and stay within `1..128` characters.
- All timestamps (`createdAt`, `updatedAt`, `lastActiveAt`) are enforced against server `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-user profile read**: `userB` requests `get /users/userA` -> DENIED.
2. **Profile list enumeration**: `userA` requests `list /users` -> DENIED.
3. **Shadow field on create**: `create /users/userA` including `isAdmin: true` -> DENIED (`hasOnly`).
4. **Forced cloud sync on create**: `create /users/userA` with `cloudSyncConsent: true` -> DENIED.
5. **Email spoofing / mutation**: `update /users/userA` changing `email` -> DENIED (`incoming().email == existing().email`).
6. **Spoofed timestamp**: `create /users/userA` with client-forged past `createdAt` -> DENIED (`request.time`).
7. **ID poisoning**: `create /users/userA/activities/${"a".repeat(200)}` -> DENIED (`isValidId`).
8. **Orphaned subcollection write**: `create /users/userA/activities/act1` when `/users/userA` does not exist -> DENIED (`exists`).
9. **Cross-owner activity injection**: `create /users/userA/activities/act1` with `ownerId: "userB"` -> DENIED.
10. **Progress range overflow**: `update /users/userA/activities/act1` with `progressPercent: 150` -> DENIED.
11. **Session hijacking**: `create /users/userA/sessions/s1` with `revoked: true` or wrong `ownerId` -> DENIED.
12. **Unauthenticated access**: Guest (`request.auth == null`) attempts any read/write -> DENIED (Guest Mode uses local IndexedDB only).
