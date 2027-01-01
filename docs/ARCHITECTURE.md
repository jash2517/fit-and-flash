# Technical Blueprint & Architecture: Fit&Flash

> This blueprint describes the original browser-local prototype. For the current PostgreSQL setup and reservation flow, see the [README](../README.md#how-it-works).

## 1. System Overview
Fit&Flash is structured as a full-stack Next.js (App Router) application utilizing React, TypeScript, Tailwind CSS, Prisma 6, and Neon PostgreSQL. Client state is synchronized with Next.js Serverless API Routes (`app/api/**/route.ts`) and stateless HMAC-SHA256 signed `HttpOnly` session cookies (`ff_session_v2`), enabling multi-role interactions (Shopper A, Shopper B, Merchant) and real-time background traffic simulation against a shared database.

```
[ Public Storefront / Local Vault ] <---> [ Next.js API Routes + Prisma 6 ] <---> [ Neon PostgreSQL ] <---> [ Merchant Ops Console ]
               ^                                            ^                                       ^
               |                                            |                                       |
     [ 3D Fit Studio (R3F/Three.js) ]             [ 10-Min Atomic Locks ]                [ Live Traffic Simulator ]
```

## 2. Technology Stack
- **Framework:** Next.js 14+ (App Router) with React 18 & TypeScript.
- **Styling:** Tailwind CSS with custom color tokens and font overrides.
- **3D Graphics:** Three.js / React Three Fiber (`@react-three/fiber`, `@react-three/drei` or Three.js canvas) for interactive garment wireframes.
- **Icons:** `lucide-react`.
- **State & Persistence:** React Context + Next.js Serverless API Routes + Prisma 6 + Neon PostgreSQL (`ff_session_v2` signed cookies).

## 3. Project Structure
```text
fit-and-flash/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── globals.css
│   ├── storefront/
│   ├── local-vault/
│   ├── orders/
│   └── merchant/
├── components/
│   ├── 3d/
│   │   └── FitStudioCanvas.tsx
│   ├── storefront/
│   │   ├── ProductCard.tsx
│   │   ├── HeroBanner.tsx
│   │   └── BrandStory.tsx
│   ├── checkout/
│   │   ├── CheckoutDrawer.tsx
│   │   └── WhatsAppNotification.tsx
│   ├── orders/
│   │   ├── ReturnModal.tsx
│   │   └── WebcamScanner.tsx
│   ├── merchant/
│   │   ├── TrafficSimulatorToggle.tsx
│   │   ├── TelemetryCards.tsx
│   │   ├── LiveEventTerminal.tsx
│   │   └── ReturnApprovalQueue.tsx
│   └── ui/
│       ├── Header.tsx
│       ├── AuthModal.tsx
│       └── Toast.tsx
├── context/
│   └── AppContext.tsx
├── data/
│   └── initialProducts.ts
├── types/
│   └── index.ts
└── docs/
    ├── PRD.md
    ├── DESIGN_SYSTEM.md
    └── ARCHITECTURE.md
```

## 4. Data Model
- **Product:** `id`, `title`, `category`, `price`, `stockCount`, `status` ('live' | 'sold-out' | 'local-vault'), `discount`, `hubLocation`, `images`, `description`, `dimensions`, `dropEndTime`.
- **Order:** `id`, `items`, `totalAmount`, `paymentMethod`, `status`, `timestamp`, `trackingId`, `hubLocation`, `returnStatus`.
- **StockLock:** `id`, `productId`, `userId`, `expiresAt`, `size`, `timerSeconds`.
- **UserSession:** `role` ('shopper-a' | 'shopper-b' | 'merchant'), `name`, `email`, `activeLocks`.

## 5. APIs and Internal Interfaces
- Simulated via custom React hooks (`useStore`, `useTrafficSimulator`) managing state transitions and atomic inventory locking.

## 6. Internal Data Flows
1. Shopper selects item -> clicks **"Lock Stock"** -> 10-minute timer initializes in global state.
2. User completes payment simulation -> stock count decrements permanently -> order record created -> WhatsApp notification triggered.
3. Merchant toggles Traffic Simulator ON -> setInterval background hook spawns simulated shopper transactions updating KPI metrics live.

## 7. Authentication and Security
- Role switcher modal simulates secure authentication between Shopper (A and B) and Merchant views with instant state persistence.

## 8. External Integrations
- `DATABASE_URL` (Neon PostgreSQL connection string) and `SESSION_SECRET` (HMAC-SHA256 session signing key).

## 9. Configuration and Deployment
- Zero-config setup: `npm install && npm run dev`. Deployable on Vercel or any static/SSR Next.js hosting provider.

## 10. Testing & Reliability
- Verified via TypeScript compiler checks (`tsc`) and local end-to-end browser testing of core user journeys.

