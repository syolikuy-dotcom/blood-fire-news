# STRIKEPOINT Firestore Security Spec (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: Player `email` lives strictly inside `/players/{uid}` and is readable ONLY by the owner (`uid == request.auth.uid`) or verified admin (`isAdmin()`). Public friend search uses `/profiles/{uid}` which MUST NEVER store `email` or `role`.
2. **Zero Self-Promotion**: On `/players/{uid}` creation, `role` MUST equal `'player'`. Players can NEVER modify `role`, `uid`, `playerId`, `accountType`, `email`, or `createdAt`.
3. **Admin Spoof Resistance**: `isAdmin()` verifies either `/admins/{uid}` existence (zero client writes) OR `request.auth.token.email_verified == true && request.auth.token.email == 'saominaja@gmail.com'`.
4. **Atomic Redeem Claims**: `/redeems/{uid}_{code}` MUST match the authenticated UID prefix, use `request.time`, be immutable (no update/delete), and atomically update `players/{uid}.lastRedeem == code` in the same batch (`getAfter`).
5. **Social Graph Integrity**: `/friendReqs` and `/invites` require `from == request.auth.uid`, `to != request.auth.uid`, `exists(/profiles/{to})`, server timestamp `t == request.time`, and strict participant-only reads/lists.
6. **Terminal State Locking**: Once a `friendReq` reaches `accepted`/`declined`, or an `invite` reaches `declined`/`left`, non-admin updates are permanently rejected.
7. **Temporal Integrity & Payload Caps**: All timestamps enforce `== request.time`. Every string, ID, and number enforces explicit type and range checks.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Escalation (create `/players/{uid}`)**: `{ ..., role: "admin" }` → `PERMISSION_DENIED`.
2. **Privilege Escalation (update `/players/{uid}`)**: `{ role: "admin" }` → `PERMISSION_DENIED`.
3. **Shadow Field Injection (`/players/{uid}`)**: `{ ..., isVerified: true, hack: 1 }` → `PERMISSION_DENIED`.
4. **PII Snooping (`get /players/{otherUid}`)**: Auth user B reads user A's private player doc → `PERMISSION_DENIED`.
5. **Email Spoofing (`isAdmin()`)**: Token with `email: "saominaja@gmail.com", email_verified: false` reads `/players/{otherUid}` → `PERMISSION_DENIED`.
6. **Currency Overflow (`/players/{uid}`)**: `{ gold: 999999999, ruby: 999999999 }` → `PERMISSION_DENIED`.
7. **ID Poisoning (`create /redeems/{1500-char-id}`)**: Doc ID > 128 chars or invalid chars → `PERMISSION_DENIED`.
8. **Fake Redeem / Missing Atomic Batch (`create /redeems/{uid}_CODE1`)**: Without matching `players/{uid}.lastRedeem == 'CODE1'` in the same batch → `PERMISSION_DENIED`.
9. **Chat Impersonation / Forged Timestamp (`create /globalChat/x`)**: `{ uid: "victim", t: 0, msg: "hi" }` → `PERMISSION_DENIED`.
10. **Friend Req Spoofing (`create /friendReqs/x`)**: `{ from: "otherUid", to: "victim", status: "accepted" }` → `PERMISSION_DENIED`.
11. **Terminal State Re-open (`update /friendReqs/{id}`)**: Changing `status` from `'declined'` back to `'accepted'` → `PERMISSION_DENIED`.
12. **Blanket List Scraping (`list /friendReqs` or `list /players`)**: Unscoped query without `where('from'|'to', '==', uid)` → `PERMISSION_DENIED`.
