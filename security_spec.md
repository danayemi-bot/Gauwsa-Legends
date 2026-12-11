# GAUWSA Security Specification (Phase 0)

## 1. Data Invariants
1. **No-Login Community Access with Strict Schema Enforcement**: Community resources (`members` public directory, `media`, `messages`, `notifications`, `associationProfile/main-profile`) are readable when `visibility == 'community'` (or `profileId == 'main-profile'`), and students can join `members` or post `messages` directly after entering their Full Name and Username without registration/login.
2. **Self-Assigned Role Prevention**: A member profile at `/members/{memberId}` can only be created with `role == "Member"`, `userId == memberId`, and `visibility == "community"`. Non-admins cannot change `role` on update.
3. **PII Isolation**: `email` (`/users/{userId}/private/info`) and `phoneNo` (`/members/{memberId}/private/contact`) remain strictly isolated and readable/writable only by an authenticated owner (`request.auth.uid`) or `isAdmin()`.
4. **Admin-Only Content**: Uploading/deleting gallery `media`, creating/updating/deleting `notifications`, deleting `members` or changing leadership roles, and editing `associationProfile` remain restricted to `isAdmin()` (`email_verified == true` bootstrap admin or `admins` allowlist).
5. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must equal `request.time`; `userId` and `createdAt` are immutable on update.
6. **Strict Keys & Size Limits**: Every document create enforces `keys().hasAll(...) && keys().hasOnly(...)`; every update enforces `affectedKeys().hasOnly(...)` and runs `isValid[Entity]()`; every string enforces `.size()` limits; every single-doc operation enforces `isValidId()`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation on Member Create**: `POST /members/stu1` with `"role": "Chair-Person"` -> Denied (`role != "Member"`).
2. **Shadow Field Injection on Member Create**: `POST /members/stu1` with extra field `"isAdmin": true` -> Denied (`hasOnly` rejects ghost key).
3. **Cross-User Profile Spoofing**: `POST /users/userB` without matching authenticated owner -> Denied (`!isOwner(userB)`).
4. **PII Email Leak Read**: Unauthenticated or non-owner `GET /users/{uidB}/private/info` -> Denied (`!isOwner(uidB) && !isAdmin()`).
5. **PII Phone Leak Read**: Unauthenticated or non-owner `GET /members/{uidB}/private/contact` -> Denied (`!isOwner(uidB) && !isAdmin()`).
6. **Member Role Escalation on Update**: Non-admin updates `/members/stu1` changing `"role": "Chair-Person"` -> Denied (`affectedKeys` excludes `role` for non-admins).
7. **Non-Admin Gallery Upload**: Student creates `/media/{id}` -> Denied (`!isAdmin()`).
8. **Non-Admin Notification Broadcast**: Student creates `/notifications/{id}` -> Denied (`!isAdmin()`).
9. **Non-Admin Hall of Fame Edit**: Student updates `/associationProfile/main-profile` -> Denied (`!isAdmin()`).
10. **Message Update / Tampering**: Attempt `PATCH /messages/{id}` -> Denied (`allow update: if false`).
11. **ID Poisoning / Oversized Payload**: Write to `/messages/{150_char_invalid_id}` or `content` > 2000 chars -> Denied (`isValidId` / `size()` limit).
12. **Client Timestamp Forgery**: Create `/messages/{id}` with backdated `createdAt` (`createdAt != request.time`) -> Denied (temporal integrity check).
