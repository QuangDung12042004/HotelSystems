# Technology Stack — ASA Grand Forest Sanctuary

## 1. Architecture Overview

Microservices architecture organized around an API Gateway, two domain-scoped .NET 8 services backed by SQL Server and RabbitMQ, and a React/TypeScript Single Page Application served by Nginx behind a Cloudflare Named Tunnel.

```
[Cloudflare Tunnel] -> [Nginx / WebClient SPA] -> [YARP ApiGateway]
                                                     ├── /api/auth, /api/rooms, /api/bookings, /api/reports, /api/users -> [HotelService (.NET 8 Clean Architecture + CQRS)]
                                                     └── /api/pos/* -> [FoodOrderService (.NET 8 POS API)]
                                                                           └── RabbitMQ (pos_room_charges_queue + DLQ) -> [HotelService Consumer]
```

## 2. Backend Services (.NET 8 / C#)

- **Runtime & SDK:** .NET 8.0 (`net8.0`, nullable reference types & implicit usings enabled).
- **API Gateway (`ApiGateway`):**
  - `Yarp.ReverseProxy` (`2.2.0`) — dynamic reverse proxy routing to `hotel-cluster` and `pos-cluster`.
  - Built-in ASP.NET Core Rate Limiting, Forwarded Headers, Health Checks (`/health`), and configurable CORS (`Cors__AllowedOriginsCsv`).
- **Hotel PMS Service (`Services/HotelService`):**
  - **Pattern:** Clean Architecture (`Hotel.Domain`, `Hotel.Application`, `Hotel.Infrastructure`, `Hotel.API`) with CQRS.
  - **Application Layer:** `MediatR` (`12.4.1`), `FluentValidation` (`11.10.0`) with pipeline `ValidationBehavior`.
  - **Data Access:** `Microsoft.EntityFrameworkCore.SqlServer` (`8.0.10`) for transactional writes/migrations and `Dapper` (`2.1.35`) for optimized read repositories (`BookingReadRepository`, `ReportReadRepository`, `RoomReadRepository`).
  - **Security:** `Microsoft.AspNetCore.Authentication.JwtBearer` (`8.0.10`), `System.IdentityModel.Tokens.Jwt` (`8.1.2`), `BCrypt.Net-Next` (`4.0.3`).
  - **Messaging & Docs:** `RabbitMQ.Client` (`6.8.1`), `Swashbuckle.AspNetCore` (`6.6.2`).
- **Food & Beverage POS Service (`Services/FoodOrderService`):**
  - `ASP.NET Core` (`net8.0`), `Microsoft.EntityFrameworkCore.SqlServer` (`8.0.10`), `Microsoft.AspNetCore.Authentication.JwtBearer` (`8.0.10`), `RabbitMQ.Client` (`6.8.1`), `Swashbuckle.AspNetCore` (`6.6.2`).

## 3. Frontend SPA (`WebClient`)

- **Core Framework & Build:** React `19.3`, TypeScript (`.ts`/`.tsx`), Vite `8.3` (`@vitejs/plugin-react` `6.1`).
- **Styling:** Tailwind CSS `3.4`, PostCSS `8.5`, Autoprefixer `10.6`.
- **State & Data Fetching:** Redux Toolkit `2.14` (`react-redux` `9.3`) for client/auth/UI state; TanStack React Query `5.107` + Axios `1.21` for server state; `nuqs` `2.10` for URL query state.
- **Forms & Validation:** `react-hook-form` `7.92`, `@hookform/resolvers` `7.0`, `yup` `1.7`.
- **Linting:** ESLint `10` (`@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`).

## 4. Data Stores & Messaging

- **Database:** Microsoft SQL Server 2022 (`mcr.microsoft.com/mssql/server:2022-latest`), separate logical databases per service (`ASA_PMS_HotelDb` and `ASA_PMS_PosDb`) with automatic EF Core migrations on startup.
- **Message Broker:** RabbitMQ `3.13-management-alpine` for asynchronous POS-to-Folio room charging (`pos_room_charges_queue` with Dead-Letter Exchange `asa_pms.pos.dlx` -> `pos_room_charges_dlq`).

## 5. Testing & Quality Assurance

- **Master Orchestrator:** `Tests/run-all-tests.ps1` (3-tier verification pipeline):
  1. **Tier 1 (Backend):** Custom .NET 8 test runner (`Tests/AsaPms.BackendTests`) covering `HotelDomainTests`, `HotelApplicationTests`, and `FoodOrderAndContractTests`.
  2. **Tier 2 (Frontend):** Node.js native test runner (`node --experimental-strip-types --test tests/*.test.mjs`), ESLint (`npm run lint`), and Vite production build (`npm run build`).
  3. **Tier 3 (E2E):** Live full-stack API test suite (`Tests/run-e2e-api-tests.mjs`) targeting `ApiGateway` on port `5000`.

## 6. Deployment & Infrastructure

- **Container Orchestration:** Docker Compose (`docker-compose.prod.yml`) on internal bridge network `asa-net` with container health checks and persistent volumes (`asa_sqlserver_data`, `asa_rabbitmq_data`).
- **Web Serving & Edge Ingress:** Nginx (`WebClient/nginx.conf`) serving the built Vite SPA with `/index.html` fallback and `/api/` proxying to `api-gateway:8080`, exposed via `cloudflare/cloudflared` Named Tunnel.
