# Security Specification — Quran Tahfeez Cloud Sync

## 1. Data Invariants
1. **Strict Ownership**: A `/users/{userId}` document may ONLY be read (`get`), created, updated, or deleted by the verified authenticated user whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`.
2. **Zero Collection Enumeration**: `allow list: if false;` on `/users/{userId}` so no user can enumerate or scrape other accounts.
3. **Immutable Provenance**: `ownerId` and `createdAt` are strictly immutable after document creation.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on creation and every update.
5. **Bounded Payload & Strict Schema**: Only explicitly allowlisted fields may exist (no shadow fields such as `role`, `isAdmin`, or `isVerified`), all strings are strictly length-bounded, all numbers are range-bounded, and all maps are size-bounded to prevent resource exhaustion.
6. **Verified Identity**: Write operations require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `get /users/userA` with `auth = null`.
2. **Cross-User Read**: `get /users/userA` authenticated as `userB`.
3. **Collection Scrape**: `list /users` authenticated as `userA`.
4. **Unverified Email Write**: `create /users/userA` where `email_verified = false`.
5. **Identity Spoofing on Create**: `create /users/userA` as `userA` with `ownerId: "userB"`.
6. **Shadow Field Injection on Create**: `create /users/userA` including ghost field `isAdmin: true`.
7. **Shadow Field Injection on Update**: `update /users/userA` adding ghost field `isVerified: true`.
8. **Immutable Field Mutation**: `update /users/userA` modifying `ownerId` or `createdAt`.
9. **Client Timestamp Forgery**: `update /users/userA` with client-forged `updatedAt != request.time`.
10. **Path ID Poisoning**: `create /users/bad$id..123` violating `^[a-zA-Z0-9_\-]+$`.
11. **Value Poisoning (Invalid Type / Oversized String)**: `update /users/userA` setting `theme: 12345` or `displayName` of 5000 chars.
12. **Out-of-Range Numeric / Invalid Theme Enum**: `update /users/userA` setting `dailyGoal: 99999` or `theme: "hacked"`.
