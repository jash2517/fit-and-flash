# Fit&Flash

> High-concurrency D2C streetwear flash-sale platform featuring real-time 3D fit visualization, atomic stock locks, and hyperlocal 24-hour return routing.

---

## Overview

**Fit&Flash** is a high-concurrency D2C e-commerce platform built to solve the most critical pain points in limited-quantity streetwear drops: bot sniping, cart overselling, sizing uncertainty, and slow multi-day returns. Built for fashion consumers seeking limited drops with sizing confidence and merchants managing flash inventories, the platform pairs an interactive 3D Fit Studio with an atomic zero-oversell reservation engine. Shoppers can test real body measurements against garment wireframes, lock inventory for 10 minutes during checkout, and route returns to local city hubs within 24 hours. The application uses a shared PostgreSQL database for inventory, reservations, orders, and returns, and includes an integrated merchant traffic simulator.

---

## Preview

<div align="center">
  <img src="public/logo.png" alt="Fit&Flash Mascot and Logo" width="160" />
  <p>
    <a href="https://fit-flash.vercel.app/" target="_blank"><strong>🌐 View Live Deployment: https://fit-flash.vercel.app/</strong></a>
  </p>
</div>

> **Live Deployment:** [https://fit-flash.vercel.app/](https://fit-flash.vercel.app/)  
> **Local Development:** Run `npm run dev` to access locally at `http://localhost:3000`.

### 🎬 Product Demo Video

<!--<video src="public/fit&flash demo.mp4" controls width="100%"></video>-->
https://www.veed.io/view/09254cbd-cbb2-49b6-81b1-05d706bae8d5?panel=share&source=landingPage

> *Watch how the 3D Fit Studio, 10-minute atomic stock reservation, and Local Vault return workflow operate in real-time.*
---

## Key Features

- **Interactive 3D Fit Studio:** Manipulate body sliders (chest, waist, height, foot dimensions) with procedurally generated Three.js wireframe shapes and tension heatmaps — an interactive 3D fit visualisation with heuristic fit estimates and a deterministic size-chart fit score (not a scientifically validated fit prediction).
- **10-Minute Atomic Stock Locks:** Atomic 10-minute inventory reservation backed by PostgreSQL conditional stock decrements within a Prisma transaction, designed to prevent overselling under concurrent reservation requests with a live sticky countdown timer.
- **Hyperlocal "Local Vault" Hubs (Prototype):** Hyperlocal returns and redistribution prototype simulating metro hub routing (Bengaluru, Mumbai, Delhi NCR) with a proposed 24-hour re-delivery target at a 10% hub discount.
- **Simulated Indian Payment Stack:** Demo checkout supporting simulated UPI QR (GPay/PhonePe), card inputs, and Cash on Delivery with demo OTP verification.
- **Simulated WhatsApp-Style Order Updates:** In-app slide-over notification drawer delivering simulated order receipts and tracking codes upon checkout.
- **Simulated Return-Tag Verification:** Timed in-app tag verification simulator (not physical webcam barcode/RFID hardware verification) for return authorization.
- **Merchant Ops Console & Traffic Simulator:** Real-time KPI telemetry (active locks, drop-off, revenue) paired with a database-backed traffic and inventory contention simulator that dispatches capped synthetic shopper bursts (up to 10 requests per burst).
- **Dual-Role Session Switcher:** Seamlessly toggle between Shopper (A/B) and Merchant roles with synchronized persistent state.

---

## Tech Stack

| Category | Technologies |
|---|---|
| **Framework & Runtime** | [Next.js 14](https://nextjs.org/) (App Router + API Route Handlers), [React 18](https://react.dev/), [Node.js](https://nodejs.org/) |
| **Language** | [TypeScript](https://www.typescriptlang.org/) |
| **Database & ORM** | [Prisma 6](https://www.prisma.io/) with PostgreSQL for local development and deployment |
| **Motion & 3D Graphics** | [Lenis](https://lenis.darkroom.engineering/), [GSAP ScrollTrigger](https://gsap.com/), [Three.js](https://threejs.org/) |
| **Styling & Icons** | [Tailwind CSS](https://tailwindcss.com/), [Lucide React](https://lucide.dev/), [Canvas Confetti](https://www.npmjs.com/package/canvas-confetti) |
| **Testing** | [Vitest](https://vitest.dev/) (Unit, Integration & Concurrency Race Tests) |

---

## Getting Started

### Prerequisites

- **Node.js**: Version `18.17.0` or higher (Node 20+ recommended)
- **Package Manager**: `npm` (bundled with Node.js), `pnpm`, or `yarn`
- **Web Browser**: Any modern browser supporting WebGL (Chrome, Edge, Safari, Firefox)

### Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd fit-and-flash
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables & database:**
   Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` in Bash). Set `DATABASE_URL` to a dedicated PostgreSQL development database and replace `SESSION_SECRET` with a random value. Google OAuth credentials are optional. Apply the schema to this development database, not to production:
   ```bash
   npm run db:generate
   npm run db:push
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Run verification checks:**
   ```bash
   npm run test
   npm run typecheck
   npm run build
   ```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

To build and run the optimized production bundle:
```bash
npm run build
npm run start
```

---

## Project Structure

```text
fit-and-flash/
├── app/
│   ├── globals.css              # Tailwind base styles and custom animations
│   ├── layout.tsx               # Root HTML layout and font configurations
│   └── page.tsx                 # Main application view and screen router
├── components/
│   ├── 3d/
│   │   └── FitStudioCanvas.tsx  # Three.js 3D garment mesh rendering canvas
│   ├── checkout/
│   │   ├── CheckoutDrawer.tsx   # 10-minute cart lock banner & payment tabs
│   │   └── WhatsAppNotification.tsx # Post-purchase slide-over notification
│   ├── hero/
│   │   ├── HeroGridBackground.tsx # Interactive WebGL synthwave grid floor
│   │   └── ImmersiveHero.tsx    # 100vh scrollytelling hero section
│   ├── mascot/
│   │   └── AnimatedMascot.tsx   # Brand mascot with jump physics and shadow
│   ├── merchant/
│   │   └── MerchantConsole.tsx  # Telemetry dashboard & live traffic simulator
│   ├── orders/
│   │   ├── OrdersSection.tsx    # Order history and return tracking view
│   │   └── ReturnTagScanModal.tsx # Webcam security tag barcode scanner
│   ├── storefront/
│   │   ├── BrandStory.tsx       # Architectural exhibition narrative section
│   │   ├── FitStudioModal.tsx   # 3D body dimension sliders & tension gauge
│   │   └── ProductCard.tsx      # Drop exhibition card with stock urgency
│   ├── ui/
│   │   ├── AuthModal.tsx        # Shopper/Merchant dual-role authentication
│   │   ├── Footer.tsx           # Global footer band
│   │   ├── Header.tsx           # Navigation bar with live cart lock badge
│   │   └── ToastContainer.tsx   # Real-time event notifications
│   └── vault/
│       └── LocalVaultSection.tsx # 24h city hub verified returns portal
├── context/
│   └── AppContext.tsx           # Browser state and API requests
├── data/
│   └── initialProducts.ts       # Curated streetwear drops catalog data
├── docs/                        # PRD, Architecture, and Design System docs
├── public/
│   └── logo.png                 # Brand logo and mascot emblem
├── tailwind.config.ts           # Design tokens, custom colors, and typography
└── tsconfig.json                # Strict TypeScript configuration
```

---

## How It Works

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

1. **Browsing & 3D Fitting:** Shoppers explore limited drops and customize sizing using the interactive Three.js 3D Fit Studio to preview tension zones before purchase.
2. **Atomic Inventory Locking:** Initiating checkout locks the item atomically for 10 minutes, preventing race conditions and cart sniping.
3. **Frictionless Settlement:** Payments are simulated via dynamic UPI QR, card tokenization, or COD with OTP verification, triggering an automated WhatsApp receipt.
4. **Hyperlocal Reverse Logistics (Prototype):** Returns use simulated tag verification and route to local metro hubs (Bengaluru, Mumbai, Delhi NCR) with a proposed 24h re-delivery target at a 10% discount.
5. **Merchant Telemetry & Simulation:** Merchants monitor live concurrency metrics and can stress-test inventory contention using the built-in bot traffic generator.

### Core Real-Time Workflow (Frontend → Backend → Database)

1. **Instant Storefront Hydration (`AppContext` + `/api/products`):** The React frontend renders immediately with initial drop metadata and hydrates live variant stock from `GET /api/products`, which queries PostgreSQL via Prisma 6 and reconciles any expired 10-minute locks.
2. **Stateless Auth & Role Enforcement (`lib/server/auth.ts`):** Every protected action verifies an HMAC-SHA256 signed `HttpOnly` cookie (`ff_session_v2`), separating `SHOPPER` and `MERCHANT` capabilities across serverless API routes.
3. **Atomic Stock Lock & Ledger (`POST /api/reservations`):** Clicking **Lock & Buy** runs a single PostgreSQL transaction that decrements `ProductVariant.availableStock` only if stock is `> 0`, creates an `ACTIVE` `Reservation` with a 10-minute `expiresAt` timestamp, and logs an `InventoryLedger` entry.
4. **Checkout & Order Settlement (`POST /api/reservations/[id]/checkout`):** Completing UPI, Card, or COD payment atomically marks the reservation `CONSUMED`, creates the `Order` record, and emits a `LiveEvent` for real-time Merchant Ops telemetry.
5. **Real-Time Merchant Ops & Simulator (`/api/merchant/metrics` & `/api/merchant/simulator`):** The Merchant Console polls live active locks, net revenue (in IST `Asia/Kolkata`), and activity events directly from PostgreSQL, while the Traffic Simulator runs synthetic lock/checkout bursts without permanently draining public storefront stock.

---

## Future Improvements

- **Live Payment Gateway Integration:** Connect production payment processors such as Razorpay or Cashfree.
- **Logistics Carrier Webhooks:** Integrate live shipping and courier tracking APIs (e.g., Delhivery, Shiprocket).
- **Multi-Tenant Cloud Persistence:** Extend the existing PostgreSQL backend to support multiple merchants with isolated data.
- **Photogrammetric AI Body Scanning:** Mobile camera scanning to auto-populate 3D body dimension sliders.

---

## Author & License

- **Project:** Fit&Flash D2C Streetwear Atelier
- **License:** Private / Proprietary
