# Implementation Plan: Self-Service Guest Booking Cancellation & Hold Countdown

## Phase 1: Backend Self-Service Cancellation & Gateway Protection [checkpoint: 66abbf7]

- [x] Task: Add `CancelPublicBookingCommand` and handler in `Hotel.Application` (TDD) 22170bb
  - [x] Write failing backend unit tests in `Tests/AsaPms.BackendTests/Suites/HotelApplicationTests.cs` covering:
    - Cancelling a `Pending` booking with matching code + phone succeeds and sets status to `Cancelled`
    - Cancelling a `Confirmed` booking with matching code + phone succeeds
    - Empty code or phone throws `DomainException`
    - Unknown code or mismatched phone returns `null` (so API yields generic `404 Not Found`)
    - Cancelling a `CheckedIn`, `CheckedOut`, or already `Cancelled` booking throws `DomainException`
  - [x] Run backend tests and confirm the new tests fail (Red phase)
  - [x] Implement `CancelPublicBookingCommand` and `CancelPublicBookingCommandHandler` in `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CancelPublicBookingCommand.cs`
  - [x] Re-run `AsaPms.BackendTests` and verify all tests pass (Green phase)

- [x] Task: Expose `POST /api/bookings/public/cancel` and add strict Gateway rate-limiting route 66abbf7
  - [x] Write/update contract tests in `Tests/AsaPms.BackendTests/Suites/HotelApplicationTests.cs` verifying `BookingsController.CancelPublicBooking` returns `200 OK` with updated `PublicBookingLookupDto` on success and `404 Not Found` on null result
  - [x] Add `[AllowAnonymous] [HttpPost("public/cancel")]` endpoint in `Services/HotelService/Hotel.API/Controllers/BookingsController.cs`
  - [x] Add dedicated YARP route `bookings-public-cancel-route` matching `/api/bookings/public/cancel` with `RateLimiterPolicy: "strict-auth"` in `ApiGateway/appsettings.json`
  - [x] Run backend build & test suite (`dotnet run --project Tests/AsaPms.BackendTests/AsaPms.BackendTests.csproj`) to verify green build

- [x] Task: Phase Verification & Checkpoint (Refer to workflow.md)

## Phase 2: Frontend Hold Countdown Utility & Self-Service Cancel UX [checkpoint: ff87d4d]

- [x] Task: Build pure hold countdown & cancellation eligibility helpers (TDD) 02143cf
  - [x] Write failing unit tests in `WebClient/tests/format.test.mjs` covering `formatHoldCountdown(deadlineUtc, now)` (active >60m, expiring soon ≤60m, expired ≤0, invalid timestamp) and `canGuestSelfCancel(status)` (`1`/`2` true, `3`/`4`/`5` false)
  - [x] Run `npm --prefix WebClient test` and confirm the new tests fail (Red phase)
  - [x] Implement `formatHoldCountdown` and `canGuestSelfCancel` in `WebClient/src/utils/format.ts`
  - [x] Re-run `npm --prefix WebClient test` and verify all unit tests pass (Green phase)

- [x] Task: Wire `useCancelPublicBookingMutation` and enhance `GuestMyBookingsDrawer` ff87d4d
  - [x] Write failing unit/config tests in `WebClient/tests/store-and-guest.test.mjs` covering public cancel payload/state transitions and saved-receipt lookup prefill behavior
  - [x] Add `cancelPublicBooking` and `useCancelPublicBookingMutation` in `WebClient/src/features/guest/api/guestQueries.ts` (calling `POST /api/bookings/public/cancel`, invalidating `PUBLIC_ROOMS_KEY`, and pushing Vietnamese confirmation toast)
  - [x] Update `WebClient/src/features/guest/components/GuestMyBookingsDrawer.tsx` to:
    - Render the live hold countdown banner (refreshing every 30s) and any staff `holdNote` / `holdExtensionMinutes` for `Pending`/`Confirmed` lookup results
    - Render the **Hủy đặt phòng** button and inline two-step confirmation panel for eligible statuses (`1`/`2`), updating displayed lookup status to `Đã hủy` on success
    - Add a **"Tra cứu & quản lý"** shortcut button on saved receipts in the `Phiếu đã lưu` tab that jumps to the `Tra cứu` tab pre-filled with the saved booking code & phone
  - [x] Run `npm --prefix WebClient test`, `npm --prefix WebClient run lint`, and `npm --prefix WebClient run build` and verify zero errors

- [x] Task: Phase Verification & Checkpoint (Refer to workflow.md)

## Phase 3: End-to-End Verification & Full-Stack Regression Suite [checkpoint: b0b5b2b]

- [x] Task: Extend Live E2E API test suite for public self-service cancellation b0b5b2b
  - [x] Add E2E test cases in `Tests/run-e2e-api-tests.mjs` covering:
    - Creating a public booking, looking it up (`GET /api/bookings/public/lookup`), verifying `checkInDeadlineUtc`
    - Rejecting mismatched phone on `POST /api/bookings/public/cancel` with `404`
    - Cancelling with matching code + phone (`200 OK`, status `Cancelled`)
    - Rejecting duplicate cancellation of an already cancelled booking (`400`)
  - [x] Execute full master test suite (`powershell -ExecutionPolicy Bypass -File Tests/run-all-tests.ps1`) and confirm Tier 1, Tier 2, and Tier 3 pass

- [x] Task: Phase Verification & Checkpoint (Refer to workflow.md)
