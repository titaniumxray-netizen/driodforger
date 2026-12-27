# DROIDFORGE Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}`, `/projects/{projectId}`, `/projects/{projectId}/files/{fileId}`, `/builds/{buildId}`, and `/signingKeys/{keyId}` belongs exclusively to a single verified Firebase Auth user (`request.auth.uid`).
2. **PII Isolation**: `/users/{userId}` contains `email` and is readable/writable strictly by `userId == request.auth.uid`.
3. **Plan Protection**: Users may create their profile with `plan == "free"` only and cannot self-upgrade `plan` to `"pro"`.
4. **Master Gate Sync**: Subcollection `/projects/{projectId}/files/{fileId}` enforces ownership against the parent `/projects/{projectId}` document on single-document reads/writes/deletes.
5. **No Secrets in Firestore**: `/signingKeys/{keyId}` stores metadata and SHA-256 fingerprints only; strict `keys().hasOnly(...)` rejects any `password`, `keystorePassword`, `keyPassword`, or `privateKey` shadow fields.
6. **Build Integrity**: `/builds/{buildId}` requires the referenced `projectId` to exist and belong to `request.auth.uid`. Terminal build statuses (`completed`, `validation_ready`, `failed`) are immutable after reaching completion.
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and `createdAt`/`updatedAt` strictly equal `request.time` on creation/update.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Identity Spoof (Project)**: Create `/projects/p1` with `ownerId: "victim-uid"`. -> Must return `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/projects/p2`. -> Must return `PERMISSION_DENIED`.
3. **Self-Upgrade Plan**: Update `/users/{uid}` setting `plan: "pro"`. -> Must return `PERMISSION_DENIED`.
4. **Shadow Field (Signing Key Password Leak)**: Create `/signingKeys/k1` including `"keystorePassword": "secret"`. -> Must return `PERMISSION_DENIED`.
5. **Cross-Tenant Project Read**: User B calls `get` on User A's `/projects/p1`. -> Must return `PERMISSION_DENIED`.
6. **Blanket List Query**: User A lists `/builds` without `where("ownerId", "==", uid)`. -> Must return `PERMISSION_DENIED`.
7. **ID Poisoning**: Create `/projects/` with ID containing `../evil` or length `> 128`. -> Must return `PERMISSION_DENIED`.
8. **Orphan Build Creation**: Create `/builds/b1` referencing non-existent `projectId: "ghost-project"`. -> Must return `PERMISSION_DENIED`.
9. **Terminal Status Tampering**: Update `/builds/b1` (currently `status: "failed"`) to `status: "completed"`. -> Must return `PERMISSION_DENIED`.
10. **Immortal Field Override**: Update `/projects/p1` modifying `createdAt` or `ownerId`. -> Must return `PERMISSION_DENIED`.
11. **Value Poisoning**: Update `/projects/p1` setting `minSdk: "not-a-number"` or `name` of 10,000 chars. -> Must return `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Create `/projects/p3` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`. -> Must return `PERMISSION_DENIED`.
