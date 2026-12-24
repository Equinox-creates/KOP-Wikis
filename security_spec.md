# KOP Support Center — Security Specification

## Data Invariants

1. `feedback/{feedbackId}` is a write-only dropbox for visitors. Visitors may create validated submissions with `status == 'new'` and `createdAt == request.time`, and may never read, list, update, or delete any submission.
2. Only verified administrators (`isAdmin()`) may read, list, update status, or delete feedback documents.
3. No shadow fields are permitted on create or update (`keys().hasOnly(...)` and `diff().affectedKeys().hasOnly(...)`).
4. `category` is restricted to `['FeedBack', 'Error', 'Suggestion', 'Other']`.
5. `message` is bounded to 3–2000 characters; `formatted` is bounded to 3–2050 characters.
6. `attachmentNames`, if present, is bounded to at most 3 items with string type and max length validation on present indices.
7. `createdAt` is server-enforced (`request.time`) and immutable on update; `updatedAt` is server-enforced (`request.time`) on update.
8. `admins/{userId}` denies all client writes; only the owning user or an admin can read their own marker document.
9. Default-deny catch-all closes all unlisted paths.

## Dirty Dozen Test Payloads

1. Shadow field injection on create (`{ ...valid, isAdmin: true }`) → DENIED.
2. Spoofed status on create (`{ ...valid, status: 'resolved' }`) → DENIED.
3. Client-forged timestamp on create (`{ ...valid, createdAt: '2020-01-01T00:00:00Z' }`) → DENIED.
4. Invalid category (`{ ...valid, category: 'Spam' }`) → DENIED.
5. Empty/too-short message (`{ ...valid, message: 'hi' }`) → DENIED.
6. Oversized message (`message.length > 2000`) → DENIED.
7. Unbounded `attachmentNames` array (`attachmentNames.length === 4`) → DENIED.
8. Non-string element in `attachmentNames` (`[123]`) → DENIED.
9. Poisoned document ID (`feedback/bad$id with spaces`) → DENIED.
10. Unauthenticated `get`/`list` on `/feedback` → DENIED.
11. Unverified email claiming admin address (`email_verified: false`) → DENIED.
12. Client write attempt to `/admins/{uid}` → DENIED.
