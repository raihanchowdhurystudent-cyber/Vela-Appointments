# Security Specification & Payload-First TDD (`dio-appoints`)

## 1. Data Invariants
1. Every document in `/appointments/{appointmentId}` MUST belong to an authenticated, email-verified user (`ownerUid == request.auth.uid` and `request.auth.token.email_verified == true`), and may only be read or listed by its owner or verified Admin (`ccebatch32@gmail.com`).
2. `ownerUid`, `referenceCode`, `specialistId`, `serviceId`, and `createdAt` are immutable after creation.
3. Terminal status locking: Once `status` becomes `'completed'` or `'cancelled'`, NO subsequent client updates are allowed (only `isAdmin()` may modify/delete).
4. `/feedbacks/{feedbackId}` is transparently readable by all users without leaking PII (no email/phone stored on public feedback docs), and only email-verified authors can submit feedback for their own `ownerUid`.
5. `/pushPreferences/{userId}` is strictly private to `userId == request.auth.uid` (`allow list: if false`).
6. All `createdAt` and `updatedAt` timestamps on Firestore writes MUST equal `request.time`.
7. Path variables MUST pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Attack Payloads (All MUST return PERMISSION_DENIED)
1. **Unauthenticated Create**: Create appointment without `request.auth`.
2. **Unverified Email Write**: Create appointment with `email_verified: false`.
3. **Cross-User Read/List**: Non-admin user attempts `get` or `list` on another user's appointments.
4. **Identity Spoofing**: Create appointment or feedback with `ownerUid: "victim_uid"` while authenticated as `"attacker_uid"`.
5. **Shadow/Ghost Field Injection**: Create appointment with extra field `forceApproved: true`.
6. **Negative / Overflow Price**: Create appointment with `priceBdt: -500` or `durationMinutes: 9999`.
7. **Temporal Forgery**: Create appointment with client-forged `createdAt` != `request.time`.
8. **Path Variable Poisoning**: Write to `/appointments/../../../etc/passwd` or a 500-char ID.
9. **Terminal State Bypass**: Non-admin attempts to revert `status: "cancelled"` back to `"upcoming"`.
10. **Immutable Field Mutation**: Owner attempts to change `referenceCode` or `specialistId` during reschedule.
11. **String Bomb**: Submit `notes` with 50,000 characters.
12. **PII Token Theft**: User B attempts `get` or `list` on `/pushPreferences/userA`.
