# Firestore Security Specification - Football Tournament App

## 1. Data Invariants
- A tournament must have an `updatedAt` server timestamp.
- A tournament must be owned by the creator (implicit for 'default' for now, but we'll move towards owner-based).
- Critical fields like `numGroups` must be numbers.
- `appTitle` must be a string with a reasonable length limit.

## 2. The "Dirty Dozen" Payloads (Testing Denials)

1.  **Anonymous Write (Pre-Auth):** Attempt to write before `ensureAuth`.
2.  **Shadow Field Injection:** Adding `isAdmin: true` to the tournament document.
3.  **Invalid Type (appTitle):** Sending `appTitle: 123`.
4.  **Resource Poisoning (Large ID):** Using a 2KB string as `tournamentId`.
5.  **Resource Poisoning (Large Title):** Sending a 1MB string as `appTitle`.
6.  **Identity Spoofing:** Attempting to update another user's tournament (if we used UIDs).
7.  **State Shortcutting:** Skipping `updatedAt` validation.
8.  **Orphaned Data:** Writing to a random collection like `/hack/me`.
9.  **Timestamp Spoofing:** Sending a client-side date instead of `serverTimestamp()`.
10. **Immutable Field Change:** (N/A for now but good to have).
11. **Negative Groups:** `numGroups: -5`.
12. **Massive List:** `matches` array with 50,000 items.

## 3. The Test Runner (Mock Tests)
- `test('Anonymous should be denied', ...)`
- `test('Malformed schema should be denied', ...)`
- `test('Proper payload should be allowed', ...)`
