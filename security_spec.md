# LabSync AI Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **User Identity & Role Integrity**: A user cannot assign themselves `admin` or `technician` privileges on creation or update (except the verified bootstrapped admin email). User PII (`email`) is strictly isolated to the account owner and verified administrators.
2. **Booking Non-Repudiation & Workflow State**: A researcher can only create bookings with `userId == request.auth.uid` and `status == 'Pending'` for an existing `equipment` document. Researchers cannot approve or reject bookings—not even their own—and administrators cannot self-approve their own booking (`existing().userId != request.auth.uid`).
3. **Atomic Slot Exclusivity**: Approved bookings claim deterministic `bookingSlots/{equipmentId}_{date}_{slotIndex}` lock documents inside a Firestore `runTransaction`. Double-booking an already locked slot fails atomically.
4. **Waitlist Uniqueness**: Waitlist entries use deterministic ID `{equipmentId}_{date}_{userId}` enforced in rules, preventing duplicate entries for the same equipment, date, and user.
5. **Notification Isolation**: Users can only read/list/mark-read their own notifications (`resource.data.userId == request.auth.uid`).
6. **Maintenance Authorization**: Any verified researcher may submit a `Fault Report` referencing an existing `equipmentId`, while only `technician` or `admin` roles may schedule service, update work statuses, or resolve maintenance records.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Role Escalation on Create**: `{ uid: "attacker", role: "admin", ... }` -> `PERMISSION_DENIED` (only `researcher` allowed for non-bootstrapped accounts).
2. **Role Escalation on Update**: Researcher updates `/users/{uid}` with `{ role: "admin" }` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['displayName', 'department', 'requestedRole', 'updatedAt'])`).
3. **Email Spoofing Admin Bypass**: Token with `email: "tanyagarg5315@gmail.com"` and `email_verified: false` -> `PERMISSION_DENIED` (`email_verified == true` required).
4. **Cross-User PII Read**: Researcher A reads `/users/{researcherB}` -> `PERMISSION_DENIED`.
5. **Blanket User List Scraping**: Researcher runs `list` on `/users` -> `PERMISSION_DENIED`.
6. **Pre-Approved Booking Injection**: Researcher creates booking with `status: "Approved"` -> `PERMISSION_DENIED`.
7. **Self-Approval Attack**: Admin tries to approve their own booking (`existing().userId == request.auth.uid`) -> `PERMISSION_DENIED`.
8. **Orphaned Booking Creation**: Booking with non-existent `equipmentId: "fake_id"` -> `PERMISSION_DENIED` (`exists()` check fails).
9. **Shadow / Ghost Field Injection**: Creating equipment or booking with extra field `isVerified: true` -> `PERMISSION_DENIED` (`keys().hasOnly(...)` rejects).
10. **Path Variable ID Poisoning**: Document ID exceeding 128 chars or containing invalid characters `../admin` -> `PERMISSION_DENIED` (`isValidId()` rejects).
11. **Terminal Booking State Tampering**: Researcher modifies a `Completed` or `Rejected` booking back to `Pending` -> `PERMISSION_DENIED`.
12. **Duplicate Waitlist Bypass**: Researcher creates waitlist entry with arbitrary random doc ID instead of `{equipmentId}_{date}_{uid}` -> `PERMISSION_DENIED`.
