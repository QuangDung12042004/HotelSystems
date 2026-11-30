# Product Definition — ASA Grand Forest Sanctuary (Hotel PMS & Guest Portal)

## 1. Product Vision & Overview

**ASA Grand Forest Sanctuary** is a full-stack luxury 5-star resort Property Management System (PMS) and Guest Portal built on a .NET 8 microservices architecture and a React/TypeScript SPA. It bridges an editorial, Vietnamese-language guest discovery and booking experience with a unified real-time staff operations workspace covering front desk, housekeeping, dining POS, staff administration, and financial reporting.

## 2. Target Users & Roles

- **Resort Guests (Public Portal):** Prospective and staying guests browsing resort suites, dining offerings, and sanctuary experiences, creating online reservations, and tracking existing booking status via public booking lookup.
- **Front-Desk & Reception Staff:** Operational staff managing live room occupancy on the Room Rack, processing check-ins, check-outs, booking holds/extensions, cancellations, and coordinating housekeeping readiness.
- **Restaurant & Room-Service Staff (POS):** F&B staff managing menu availability, creating dine-in or room-service orders, and posting charges directly to guest room folios.
- **Managers & Administrators (`Admin`, `Manager`):** Leadership configuring room inventory and room types, managing staff accounts and active status, toggling room maintenance, and monitoring revenue and occupancy reports.

## 3. Core Capabilities

### Guest Portal
- **Sanctuary Showcase:** Curated luxury resort presentation featuring hero showcase, room previews, culinary highlights, and sanctuary experiences.
- **Online Reservation, Hold Countdown & Self-Service Cancellation:** Validated guest booking modal with real-time reservation hold countdowns (`checkInDeadlineUtc`), one-click saved-receipt lookup, and self-service public booking lookup & cancellation for `Pending`/`Confirmed` reservations (`GuestMyBookingsDrawer`, `POST /api/bookings/public/cancel`).
- **Production Resilience:** Disables mock/fallback data in production mode and surfaces clear maintenance/retry states when backend APIs are unreachable.

### Hotel Operations (`HotelService`)
- **Room Rack & Inventory Management:** Real-time room status visualization, room type configuration, room creation/deletion, maintenance toggling, and housekeeping cleaning confirmation.
- **Booking Lifecycle Management:** End-to-end reservation workflow including creation, hold extension, check-in, check-out, cancellation, and no-show handling.
- **Revenue & Occupancy Reporting:** Aggregated revenue and occupancy analytics for management visibility.
- **Identity & Access Control:** JWT-based authentication, BCrypt password hashing, role-based authorization (`Admin`, `Manager`, staff roles), and production-safe admin bootstrap seeding.

### Dining & Room-Service POS (`FoodOrderService`)
- **Menu & Order Management:** Dynamic menu item management and POS order processing for restaurant and in-room dining.
- **Event-Driven Folio Charging:** Publishes `PosOrderChargedEvent` messages via RabbitMQ (with Dead-Letter Queue protection via `asa_pms.pos.dlx` -> `pos_room_charges_dlq`) so room-service charges reliably synchronize to `HotelService` guest folios.

### Platform & Deployment
- **Unified API Gateway:** YARP Reverse Proxy providing centralized routing (`/api/*`), rate limiting, forwarded headers, health checks, and configurable CORS.
- **Containerized Production Stack:** Multi-container Docker Compose deployment with SQL Server 2022, RabbitMQ 3.13, automated EF Core migrations, Nginx SPA hosting, and Cloudflare Named Tunnel ingress.

## 4. Product Goals & Success Criteria

1. **Seamless Guest-to-Staff Continuity:** Online guest bookings and in-room POS orders flow immediately into front-desk operations and guest folios without manual reconciliation.
2. **Operational Reliability:** Asynchronous messaging with Dead-Letter Queues, health-checked containers, and automated multi-tier testing (backend domain/application/POS tests, frontend unit/lint/build checks, and E2E API tests) prevent regressions.
3. **Production-Grade Security:** Strict secret requirements (JWT keys, admin bootstrap password), no weak demo accounts in production, and explicit CORS/rate-limiting policies at the gateway.
