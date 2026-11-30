# Specification: Self-Service Guest Booking Cancellation & Hold Countdown

## 1. Overview

Enable resort guests using the **ASA Grand Forest Sanctuary** Guest Portal (`GuestMyBookingsDrawer`) to monitor their active booking hold deadline in real time (`checkInDeadlineUtc`) and cancel eligible `Pending` or `Confirmed` bookings directly via self-service verification (booking code + registered phone number), without requiring front-desk intervention.

## 2. Functional Requirements

### 2.1 Backend — Public Self-Service Cancellation (`HotelService`)
- **Command & Handler (`CancelPublicBookingCommand`):**
  - Accepts `BookingCodeOrId` (`string`) and `GuestPhone` (`string`).
  - Validates that both inputs are non-empty; throws `DomainException` with localized Vietnamese message when missing.
  - Verifies identity using the same normalized booking code / GUID and phone-matching semantics as `LookupPublicBookingQuery` (via `IBookingReadRepository` lookup + loading the aggregate via `IUnitOfWork.Bookings`).
  - If no matching booking is found (or phone does not match), returns `null` so the controller responds with `404 Not Found` and a generic non-enumerating Vietnamese error message (`Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại đã nhập.`).
  - **Eligibility Guard:** Only bookings in `BookingStatus.Pending` (`1`) or `BookingStatus.Confirmed` (`2`) can be cancelled via self-service.
    - `CheckedIn` (`3`), `CheckedOut` (`4`), or `Cancelled` (`5`) bookings MUST be rejected with a clear `DomainException` (`400 Bad Request` via `AsaExceptionMiddleware`).
  - Invokes `booking.CancelBooking()`, persists via `IUnitOfWork.SaveChangesAsync`, and returns updated cancellation confirmation payload (`PublicBookingLookupDto` with status `Cancelled`).
- **API Endpoint (`BookingsController`):**
  - Expose `[AllowAnonymous] [HttpPost("public/cancel")]` accepting `{ code, phone }`.
  - Returns `200 OK` with the updated booking summary on success, `404 Not Found` when unmatched, and `400 Bad Request` on invalid state or validation error.

### 2.2 API Gateway — Abuse Protection (`ApiGateway`)
- Add a dedicated YARP route in `ApiGateway/appsettings.json` matching `/api/bookings/public/cancel` with the stricter `strict-auth` rate-limiter policy to prevent automated code/phone enumeration, while keeping `/api/bookings/{**catch-all}` on `standard-api`.

### 2.3 Frontend — Hold Countdown & Self-Service Cancel UX (`WebClient`)
- **Hold Countdown Helper & Component:**
  - Create a pure, unit-testable countdown utility (`formatHoldCountdown(deadlineUtc, now)` and `canGuestSelfCancel(status)` in `WebClient/src/utils/format.ts`) that computes remaining time (`giờ`, `phút`) until `checkInDeadlineUtc` and distinguishes:
    - Active hold (> 60 minutes remaining) — calm forest/emerald styling.
    - Expiring soon (≤ 60 minutes remaining) — warm amber warning styling.
    - Expired (`<= 0`) — clear expired state (`Đã quá hạn giữ phòng`).
  - Display the live hold countdown (refreshing every 30s) inside `GuestMyBookingsDrawer` lookup results for `Pending` (`1`) and `Confirmed` (`2`) bookings, alongside any `holdNote` / `holdExtensionMinutes` extended by staff.
- **Self-Service Cancel Flow (`GuestMyBookingsDrawer` & `guestQueries.ts`):**
  - Add `cancelPublicBooking` and `useCancelPublicBookingMutation` calling `POST /api/bookings/public/cancel`.
  - In `GuestMyBookingsDrawer` lookup results, show a **Hủy đặt phòng** action button **only** when `status === 1` (`Pending`) or `status === 2` (`Confirmed`).
  - Clicking **Hủy đặt phòng** opens an inline two-step confirmation panel inside the drawer summarizing the booking code, room, dates, and warning that cancellation cannot be undone.
  - On confirm:
    - Shows loading spinner and disables duplicate clicks.
    - On success: updates the displayed lookup result status to `Đã hủy` (`5`), invalidates `PUBLIC_ROOMS_KEY` so room availability updates immediately, and pushes a Vietnamese confirmation toast (`ToastContainer`).
    - On error: displays the server error message cleanly inside the drawer without closing it.
  - Also provide a quick **"Tra cứu & quản lý"** shortcut on saved receipts in the `Phiếu đã lưu` tab that switches to the `Tra cứu` tab pre-filled with the saved booking code/phone so guests can immediately check hold status or cancel.

## 3. Non-Functional Requirements

- **Security:** Never expose full unmasked phone numbers in public responses; enforce identical generic `404` responses for unknown code vs. mismatched phone; protect `POST /api/bookings/public/cancel` with `strict-auth` rate limiting at `ApiGateway`.
- **Visual & Motion Compliance:** Adhere to `conductor/product-guidelines.md` (Vietnamese UI, Ivory/Obsidian/Forest/Champagne tokens, `font-mono` for booking codes and countdown timers, 60fps compositor-only `transform`/`opacity` animations).
- **Production Safety:** Never mock or simulate cancellation in `PROD`; always require live API confirmation.
- **Testability:** Pure countdown formatting and eligibility helpers tested in `WebClient/tests/`, backend command/handler/domain rules tested in `Tests/AsaPms.BackendTests/`, and live endpoint covered in `Tests/run-e2e-api-tests.mjs`.

## 4. Acceptance Criteria

1. Looking up a `Pending` or `Confirmed` booking in `GuestMyBookingsDrawer` displays the live hold countdown calculated from `checkInDeadlineUtc` (plus any staff hold extension info).
2. Guests can cancel a `Pending` or `Confirmed` booking after inline confirmation using matching `code` + `phone`; the booking transitions to `Cancelled` in `HotelService` and room availability refreshes immediately on `GuestPortal`.
3. Submitting an unmatched `code`/`phone` returns `404` without leaking whether the code exists; attempting to cancel a `CheckedIn`, `CheckedOut`, or already `Cancelled` booking returns `400` with a localized Vietnamese explanation.
4. Saved receipts in the `Phiếu đã lưu` tab offer a one-click jump to the `Tra cứu` tab pre-filled with that booking's code and phone.
5. All automated tests pass via `Tests/run-all-tests.ps1` (Tier 1 BackendTests, Tier 2 Frontend unit tests + ESLint + Vite build, and Tier 3 E2E API suite when gateway is online).

## 5. Out of Scope

- Online payment refunds or payment gateway integration.
- Guest self-service date modification or room upgrade (remains front-desk managed).
- Email/SMS cancellation notifications.
