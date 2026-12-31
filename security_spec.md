# Sankalpa Firestore Security Specification

## Data Invariants
1. Every document lives strictly under `/users/{userId}/...` and is readable/writable only by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. Every `list` rule explicitly checks `resource.data.ownerId == request.auth.uid`.
3. `ownerId` and `createdAt` are immutable on updates; `createdAt` and `updatedAt` must equal `request.time`.
4. All IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
5. Every string field is strictly length-bounded; every list is strictly size-bounded.
6. `digestLogs` are append-only (no update or delete). `settings/digest` cannot be deleted.
7. Archived `done` goals only accept updates to `completionNotes`/`completedDate`/`updatedAt` or an explicit reopen back to `active`.

## Red Team Adversarial Payloads Verified Against Rules
1. Cross-user read on `/users/victimUid/goals/g1` -> Denied (`isVerifiedOwner`).
2. Unverified email write on `/users/myUid/goals/g1` -> Denied (`email_verified == true`).
3. Shadow field `isAdmin: true` injected on goal create -> Denied (`hasOnly`).
4. Oversized 1500-char ID poisoning -> Denied (`isValidId`).
5. Spoofed `ownerId: 'otherUid'` on loss create -> Denied (`data.ownerId == userId`).
6. Forged client `createdAt` timestamp -> Denied (`incoming().createdAt == request.time`).
7. Invalid enum `lossType: 'crypto'` -> Denied (`in ['stock', 'rent', ...]`).
8. Negative `amountInr: -500` on budget item -> Denied (`>= 0`).
9. Mutating `title` of archived `done` goal without reopening -> Denied (`affectedKeys().hasOnly(['completionNotes', 'completedDate', 'updatedAt'])`).
10. Modifying `digestLogs` audit record -> Denied (`allow update: if false`).
11. Unbounded `recipients` list with 20 emails -> Denied (`size() <= 5`).
12. Deleting `settings/digest` -> Denied (`allow delete: if false`).
