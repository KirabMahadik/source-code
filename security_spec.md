# Security Specification — PK Travels

## 1. Data Invariants
1. **PII Isolation**: Private contact info (`users/{userId}/private/info`) is readable and writable ONLY by the verified owning user (`request.auth.uid == userId`).
2. **Booking Ownership & Driver Scope**: A booking (`/bookings/{bookingId}`) can only be read (`get`/`list`) by its `passengerUid` or `driverUid`. Blanket reads are forbidden.
3. **Immutable Booking Identity**: `bookingId`, `pnr`, `passengerUid`, `driverUid`, `tripId`, `tripDateKey`, `busNumber`, `totalAmount`, `seatNumbers`, and `createdAt` can never be modified after creation.
4. **Action-Based Updates & Terminal State Locking**: Booking updates must pass `isValidBooking(incoming())` and match an explicit allowed action (`sharePickup`, `markReminder`, `updateBusTelemetry`, `updatePickupStatus`, `cancelBooking`). Cancelled/completed bookings reject further state transitions.
5. **Append-Only Seat Ledger**: `/tripAvailability/{tripDateKey}` supports `get` only (no `list` scraping). Updates can only append 1–6 seats while retaining all `existing().bookedSeats`.
6. **Immutable Notifications**: `/bookings/{bookingId}/notifications/{notifId}` enforces Master Gate parent verification and disallows update/delete.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.

## 2. The "Dirty Dozen" Malicious Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing on Create**: Creating `/bookings/b1` with `passengerUid: "victim_uid"` while authenticated as `attacker_uid`.
2. **Unverified Email Write**: Creating `/bookings/b2` with `request.auth.token.email_verified == false`.
3. **Ghost / Shadow Field Injection**: Updating `/bookings/b1` with extra key `isAdminOverride: true`.
4. **PII Cross-User Read**: Reading `/users/victim_uid/private/info` while authenticated as `attacker_uid`.
5. **Blanket Booking List**: Listing `/bookings` without `where('passengerUid', '==', uid)` or `where('driverUid', '==', uid)`.
6. **ID Poisoning**: Creating `/bookings/` with a 1500-char ID or invalid characters (`../bad$id`).
7. **Value Poisoning on Pickup**: Updating `pickupLandmark` with a 500-character string (limit 200).
8. **Seat Ledger Erasure**: Updating `/tripAvailability/t1_2026-12-20` with fewer seats than `existing().bookedSeats`.
9. **Terminal State Resurrection**: Updating a booking whose `existing().bookingStatus == 'cancelled'` back to `'confirmed'`.
10. **Client Timestamp Forgery**: Creating a booking with client-supplied `createdAt` instead of `request.time`.
11. **Amount Tampering**: Updating `totalAmount` after payment confirmation.
12. **Subcollection Orphan Write**: Creating `/bookings/nonexistent_id/notifications/n1` without a valid parent booking owned by the caller.
