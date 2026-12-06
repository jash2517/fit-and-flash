# Fit&Flash

A streetwear flash-sale demo with a Three.js Fit Studio, ten-minute stock reservations, and a returns-to-resale flow. In 2.0, **PostgreSQL is the source of truth for inventory**. Shoppers on different browsers now reserve from the same stock.

[Open the demo](https://fit-flash.vercel.app/) · [Watch the product walkthrough](https://www.veed.io/view/09254cbd-cbb2-49b6-81b1-05d706bae8d5) · [Read the architecture](docs/ARCHITECTURE.md)

## What you can try

- **Browse and fit:** Explore the scroll-driven storefront and preview a size in the interactive Fit Studio.
- **Reserve and check out:** Lock one unit of a selected size for ten minutes, then complete or cancel a demo checkout.
- **Return and resell:** Submit a demo tag scan, approve the return as a merchant, and see the item reappear in the Local Vault.

Checkout (UPI, card, and COD), the in-app WhatsApp-style receipt, tag scanning, and fulfillment are simulations. Do not enter real payment details.

## Stack

| Layer | Technology |
| --- | --- |
| UI | Next.js App Router, React, TypeScript, Tailwind CSS |
| 3D and motion | Three.js, Lenis, GSAP ScrollTrigger |
| API and data | Next.js route handlers, Prisma, PostgreSQL |
| Tests | Vitest |

## Lock & Buy: from click to database

```mermaid
sequenceDiagram
    participant Browser as Browser (Fit Studio)
    participant API as Next.js reservation API
    participant Service as Commerce service (Prisma)
    participant DB as PostgreSQL

    Browser->>API: Click Lock & Buy, POST product ID, size, and request key
    API->>API: Check signed-in session and required fields
    API->>Service: Reserve the selected size
    Service->>DB: In one transaction, subtract 1 only if stock is available
    alt Reservation created
        Service->>DB: Insert the 10-minute reservation and inventory ledger entry
        DB-->>Service: Commit changes together
        Service-->>API: Reservation ID and expiration time
        API-->>Browser: 201 Created
        Browser->>Browser: Open checkout and show the countdown
    else Selected size is out of stock
        DB-->>Service: No inventory row changed
        Service-->>API: Sold out
        API-->>Browser: 409 Conflict
        Browser->>Browser: Show the error and refresh stock
    end
```

The database checks stock at the moment it updates the row, so two shoppers cannot both claim the last unit of the same size. If inserting the reservation fails, the transaction rolls back the stock change. The countdown displays the expiration from the server; it does not own the stock.

**Follow the code:** [Fit Studio](components/storefront/FitStudioModal.tsx) → [browser request in AppContext](context/AppContext.tsx#L429) → [reservation route](app/api/reservations/route.ts#L56) → [transaction](lib/server/commerce.ts#L148) → [database schema](prisma/schema.prisma).

## Run locally

You need **Node.js 22**, npm, and a **dedicated PostgreSQL development database**. Use a local PostgreSQL installation or a separate hosted development database. SQLite is not supported by the current schema.

1. Clone the repository:

   ```sh
   git clone https://github.com/jash2517/fit-and-flash.git
   cd fit-and-flash
   ```

2. Copy [`.env.example`](.env.example) to `.env` (PowerShell: `Copy-Item .env.example .env`; Bash: `cp .env.example .env`). Set `DATABASE_URL` to your dev database's PostgreSQL URL and replace `SESSION_SECRET` with a random value. Generate one with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Apply the schema to your **development database only**, then start the app:

   ```sh
   npm ci
   npm run db:push
   npm run dev
   ```

4. Open [localhost:3000](http://localhost:3000). The app seeds the demo catalog and accounts on first use. The demo sign-in does not require Google OAuth. To enable Google sign-in, set both Google credentials and register `http://localhost:3000/api/auth/google/callback` as the local redirect URI.

### Verify

```sh
npm run typecheck
npm test
npm run build
```

Point `DATABASE_URL` at an isolated PostgreSQL database with the schema applied before running `npm test`. The [integration test](tests/commerce.integration.test.ts#L110) exercises 25 reservation attempts against 5 units and checks that exactly 5 succeed. In the browser, open DevTools → **Network** and watch the reservation request when you click **Lock & Buy**.

## License

Private / Proprietary.
