# Fit&Flash architecture

Fit&Flash 2.0 is one Next.js App Router application. The browser renders the storefront, Fit Studio, checkout, and merchant views. Server-side route handlers authenticate requests and run commerce operations. Prisma reads and writes PostgreSQL, the shared source of truth across browser sessions.

## Where to read the code

| Layer | Start here | Responsibility |
| --- | --- | --- |
| Storefront and 3D | [FitStudioModal](../components/storefront/FitStudioModal.tsx), [FitStudioCanvas](../components/3d/FitStudioCanvas.tsx) | Size selection, fit inputs, and the 3D preview |
| Browser state | [AppContext](../context/AppContext.tsx) | Calls the API, keeps UI state, and refreshes catalog, reservation, and order data |
| HTTP API | [Route handlers](../app/api) | Session checks, request handling, HTTP responses |
| Commerce rules | [commerce.ts](../lib/server/commerce.ts) | Reserve, cancel, reconcile expirations, simulate checkout, and process returns |
| Persistence | [Prisma schema](../prisma/schema.prisma), [seed.ts](../lib/server/seed.ts) | Products, size variants, reservations, orders, inventory ledger, returns, and demo data |

## The reservation boundary

Start with the [click-to-database diagram](../README.md#lock--buy-from-click-to-database).

1. The Fit Studio passes the selected product and size to `lockStock`. The browser sends `productId`, `size`, and an `idempotencyKey` to `POST /api/reservations`.
2. The route checks the session and required fields. The commerce service resolves the product and size variant and checks whether the operation is allowed.
3. Inside one Prisma transaction, PostgreSQL conditionally decrements the selected variant only when its available stock is at least one. A successful update is followed by a reservation and ledger entry. An error rolls the transaction back.
4. The API returns `201` for a new reservation, `200` for a recognized request key, or an error such as `409` when the size is sold out. The browser uses the returned timestamp for the countdown.
5. Cancellation and expiry reconciliation restore stock through server-side state transitions. The browser timer is a display, not a mechanism for returning stock.

## What is simulated

A demo checkout can write an order to PostgreSQL without charging a payment method. The WhatsApp-style receipt is in-app. The return scan, merchant traffic, and fulfillment flows use demo behavior. The traffic simulator is not a production load benchmark.

## Runtime and verification

- Next.js needs a server runtime; a static-only export cannot run the API routes.
- Use a dedicated PostgreSQL database for development and an isolated one for tests. Configure `DATABASE_URL` and `SESSION_SECRET`; Google OAuth is optional. See the [local setup](../README.md#run-locally) and [environment template](../.env.example).
- The [commerce integration suite](../tests/commerce.integration.test.ts) covers reservation contention, expiry reconciliation, and simulated checkout and returns.
