# RythuKitchen — Farm-to-Kitchen Direct Sourcing Hub

[![Next.js](https://img.shields.io/badge/Next.js-15.1-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-11.15-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Node.js](https://img.shields.io/badge/Node.js-22+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.21-14532D?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![JWT](https://img.shields.io/badge/Auth-JWT-D97706?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![Recharts](https://img.shields.io/badge/Charts-Recharts-15803D?style=for-the-badge)](https://recharts.org/)

**RythuKitchen** is a full-stack **Farm-to-Kitchen Direct Sourcing Hub** built for Indian local food supply chains—connecting smallholder farmers in villages such as **Namburu, Mangalagiri, and Tenali** directly with restaurants, hostel messes, and apartment community kitchens.

Designed with a **Modern Organic Agritech** aesthetic (`#14532D` Forest Green, `#D97706` Harvest Amber, `#FAF9F6` Warm Cream, glassmorphic cards, and spring-physics Framer Motion interactions), the platform supports **₹ INR currency**, **kg bulk weights**, **English / తెలుగు (Telugu) bilingual toggles**, **live 8:00 PM cutoff timers**, **atomic PostgreSQL inventory checkout**, and **UPI split-payouts**.

---

## Architecture Summary

```text
new/
├── package.json                      # Root workspace runner using concurrently (API + WEB)
├── .gitignore                        # Excludes node_modules, .next, .env*, build caches, OS files
├── README.md
├── backend/                          # Node.js + Express REST API
│   ├── .env.example
│   ├── database/
│   │   ├── schema.sql                # PostgreSQL relational schema & indexes
│   │   └── seed.sql                  # Realistic Andhra Pradesh farm-to-kitchen seed data
│   └── src/
│       ├── config/                   # env.js, db.js (pg Pool)
│       ├── controllers/              # auth, produce, order (BEGIN/COMMIT/ROLLBACK), delivery, admin
│       ├── middleware/               # JWT verification, role guards, error handler
│       ├── routes/                   # REST endpoints under /api/*
│       ├── scripts/initDb.js         # Automated schema + bcrypt password + seed runner
│       └── server.js
└── frontend/                         # Next.js 15 App Router + Tailwind + Framer Motion
    ├── .env.example
    └── src/
        ├── app/
        │   ├── page.tsx              # Hub overview, live harvest preview & JWT role entry
        │   └── dashboard/
        │       ├── kitchen/          # Marketplace, slide-over bulk cart & Digital GST Invoice modal
        │       ├── farmer/           # Bilingual EN/తెలుగు UI, harvest drawer & UPI payout tracker
        │       ├── driver/           # Route timeline, digital weigh-in & kitchen POD drop-off
        │       └── admin/            # KPI bento grid, Recharts analytics & UPI split-payout matrix
        ├── components/               # AnimatedCounter, CutoffTimer, OrderStepper, QuickRoleSwitcher
        ├── context/AuthContext.tsx   # JWT session + instant role-switching state
        └── lib/                      # api.ts & i18n.ts (EN/తెలుగు dictionary, INR formatters)
```

### Core Engineering Highlights
- **Zero-Oversell Transactional Checkout (`POST /api/orders`)**: Wraps order creation in PostgreSQL `BEGIN` / `COMMIT` / `ROLLBACK` with deterministic `SELECT ... FOR UPDATE OF p` row-level locks on `produce_listings`, automatically decrementing stock, generating crate delivery manifests, and computing per-farmer UPI payout splits.
- **JWT & HTTP-Only Cookie Auth + Strict Role-Based Routing (`AuthGuard`)**: Enforces `kitchen`, `farmer`, `driver`, and `admin` permissions via `bcryptjs` password hashing, `jsonwebtoken` (`{ user_id, username, role, full_name }`), HTTP-only cookies + Bearer tokens, and frontend `AuthGuard` redirects.

### Driver Profile API

Both endpoints require the existing JWT session and the `driver` role. They always use the authenticated user ID, so a driver cannot request or update another driver's profile.

- `GET /api/drivers/profile` returns the driver's `user_id`, full name, phone, email, vehicle type, vehicle registration, driving licence number, village/city, and verification status.
- `PUT /api/drivers/profile` accepts one or more editable fields: `full_name`, `phone`, `email`, `vehicle_type`, `vehicle_registration`, `license_number`, and `village_or_city`. User ID, role, verification status, and password fields are rejected. Email, phone, vehicle registration, and licence duplicates return `409`; invalid or protected fields return `400`.

Responses use the standard success envelope `{ success, message, data }`. A driver without a profile row yet receives the same profile resource with empty vehicle fields and `pending` status; the first update creates that row while preserving verification state thereafter.

### Driver Availability API

- `GET /api/drivers/availability` returns `{ availability_status, availability_updated_at, active_deliveries }` for the authenticated driver.
- `PATCH /api/drivers/availability` accepts `{ "availability_status": "AVAILABLE" }` or `{ "availability_status": "UNAVAILABLE" }`. Responses use the standard success envelope. `ON_DELIVERY` is workflow-managed and rejected when sent by a client. Drivers with active assigned deliveries cannot change their availability; pickup or an `In Transit` order status sets `ON_DELIVERY`, and drop-off or a `Delivered` order status returns the driver to `AVAILABLE` when no active assignments remain.
- Both endpoints require JWT authentication and the `driver` role. Invalid values return `400`; active delivery locks return `409`.

The existing `driver_profiles.availability_status` field is reused. Apply `backend/database/migration_054_driver_availability.sql` after migration 051 on existing databases to allow the workflow-managed `on_delivery` value; fresh schema bootstraps include the same constraint.

### Delivery Assignment API

Delivery assignment uses the existing one-to-one `deliveries` rows and `orders.driver_id`; no duplicate assignment table is created. Apply `backend/database/migration_056_delivery_assignment.sql` after the driver foundation and availability migrations on existing databases. It adds `assignment_status`, `assigned_at`, and `assigned_by`, backfills existing assigned rows, and indexes assignment status. Fresh schema bootstraps include these fields.

- `GET /api/deliveries/available` requires an admin JWT and returns farmer-ready orders in `Harvested` or `Quality Checked` state with no assignment, plus verified drivers whose availability is `available`.
- `POST /api/deliveries/assign` requires an admin JWT and accepts `{ "order_id": 123, "driver_id": 45 }`. The driver must have a verified profile and be available; the order must be farmer-ready and eligible, and neither the order nor driver may have a conflicting active assignment. The handler locks rows in a PostgreSQL transaction, stores `assigned`, `assigned_at`, and `assigned_by`, sets both existing driver references, and changes availability to `on_delivery` atomically. Validation failures return `400`, missing resources return `404`, and conflicts return `409`.
- `GET /api/deliveries/assigned` requires a verified driver JWT and returns only that authenticated driver's active assignments. It does not accept a driver ID from the caller.

New kitchen orders are created unassigned so only the admin assignment API can allocate a verified, available driver. Completing delivery changes the existing assignment status to `completed`.

### Pickup Status API

Apply `backend/database/migration_057_pickup_status.sql` after migration 056 on existing databases. The migration extends `deliveries` with the current pickup status and update timestamp, and creates `delivery_pickup_status_history` for the append-only event timeline. Existing assigned deliveries are backfilled as `ASSIGNED` (or `PICKED_UP` when pickup was already verified).

- `GET /api/deliveries/:deliveryId/pickup` requires a driver or admin JWT. Drivers can view only their assigned delivery; admins can view any delivery. The response includes current status and ordered audit history.
- `PATCH /api/deliveries/:deliveryId/pickup` requires an authenticated, verified driver assigned to that delivery and accepts `{ "status": "ARRIVED_AT_FARM", "notes": "Reached farm gate" }` (notes are optional, up to 500 characters).
- Statuses advance one step at a time: `ASSIGNED` → `ARRIVED_AT_FARM` → `PICKUP_IN_PROGRESS` → `PICKED_UP`. Repeated and skipped updates return `409`; invalid fields and IDs return `400`; other drivers receive `403`.
- The existing weighed-pickup request on the same PATCH path remains supported when sent without a `status` field. It accepts the delivery ID (and falls back to the former order-ID lookup for older clients), requires pickup progress to have reached `PICKUP_IN_PROGRESS` or `PICKED_UP`, records weight and cold-chain verification, and marks the order In Transit. Pickup status events and assignment-created `ASSIGNED` events are written in the same transaction as their state changes.

The driver dashboard loads the status history for each assigned delivery and shows the four pickup steps with timestamps. Drivers can advance the first three steps from the pickup card; the existing weigh-in action completes pickup verification.

### Delivery Status API

Apply `backend/database/migration_058_delivery_status.sql` after migration 057 on existing databases. It adds delivery progress state and a timestamp to the existing `deliveries` row, plus `delivery_status_history` with previous/new values, actor, notes, and timestamps. Existing picked-up, in-transit, and completed rows are backfilled.

- `GET /api/deliveries/:deliveryId/status` requires a driver or admin JWT. Admins can view any delivery; drivers can view only their own. The response includes current state and audit history.
- `PATCH /api/deliveries/:deliveryId/status` requires the authenticated, verified assigned driver and accepts `{ "status": "IN_TRANSIT", "notes": "Optional note" }`.
- Transitions are sequential: `PICKED_UP` → `IN_TRANSIT` → `ARRIVED_AT_DESTINATION` → `DELIVERED`. `IN_TRANSIT` requires the pickup status and weighed pickup verification to be complete. Updates lock the delivery row and write status/history in one transaction; completed deliveries reject further updates with `409`.
- `DELIVERED` completes the assignment and order only when a proof record exists. Driver availability is recalculated after completion and returns to `available` only when no other active deliveries remain. Delivery proof submission atomically creates the proof and final status event.

The driver dashboard shows delivery states and event timestamps below the pickup timeline. Drivers advance transit and destination statuses there; final completion requires the proof-of-delivery form.

### Delivery Progress API

Apply `backend/database/migration_058_delivery_status.sql` after migration 057 on existing databases. It reuses the `deliveries` row for the current delivery status and adds `delivery_status_history` for each previous/new status, actor, optional note, and timestamp. Existing pickup-verified and completed orders are backfilled.

- `GET /api/deliveries/:deliveryId/status` requires a driver or admin JWT. Admins can view any status; drivers can view only deliveries assigned to them.
- `PATCH /api/deliveries/:deliveryId/status` requires a verified driver JWT for the assigned driver and accepts `{ "status": "IN_TRANSIT", "notes": "Optional note" }`.
- Sequential transitions: `PICKED_UP` → `IN_TRANSIT` → `ARRIVED_AT_DESTINATION` → `DELIVERED`. Transit is blocked until pickup is both `PICKED_UP` and weighed/verified. Repeated or skipped transitions return `409`.
- Updates lock the delivery row and update status/history in one transaction. `DELIVERED` also completes the assignment/order and recalculates availability; the driver becomes `available` only when no other active assignments remain. Completed deliveries are immutable through this API.
- The legacy `/dropoff` endpoint returns `410` and directs clients to the proof-of-delivery API. No photo/signature upload is offered because the project has no evidence storage infrastructure.

The driver dashboard displays delivery status and event timestamps alongside pickup progress. It allows the driver to mark transit and destination arrival; the proof-of-delivery form records final completion.

### Proof of Delivery API

Apply `backend/database/migration_060_proof_of_delivery.sql` after migration 058 on existing databases. It adds one immutable proof record per delivery with recipient, confirmation, received weight, optional notes, submitter and timestamp. No photo or signature evidence is stored because no file storage service exists.

- `POST /api/deliveries/:deliveryId/proof-of-delivery` requires an authenticated, verified driver assigned to an active delivery at `ARRIVED_AT_DESTINATION`. It accepts `recipient_name`, `confirmation_details`, `delivered_quantity_kg`, and optional `notes`. The received weight must be positive and cannot exceed the verified pickup weight (or expected weight if pickup weight is unavailable).
- Proof submission, `DELIVERED` status/history, order completion and driver availability recalculation happen in one transaction. A delivery can have only one proof; duplicate submissions return `409`. Proof records cannot be edited through the API.
- The migration does not invent proof records for deliveries completed before this feature; those historic deliveries may return `{ proof: null }` because the old generated photo references were not evidence.
- `GET /api/deliveries/:deliveryId/proof-of-delivery` is available to the assigned driver, the kitchen that owns the order, and admins. It returns `{ proof: null }` if proof has not been submitted yet.
- Direct `PATCH /api/deliveries/:deliveryId/status` to `DELIVERED` requires an existing saved proof. The old order-ID `/dropoff` route no longer completes deliveries and returns `410`.
- Driver dashboard users submit recipient, confirmation and quantity details after destination arrival. The kitchen dashboard shows the saved proof. Both use English/Telugu labels.

### Delivery Tracking Timeline

- `GET /api/deliveries/:deliveryId/tracking` returns the delivery's assignment, pickup and delivery progress as one chronological timeline. It reads assignment timestamps from `deliveries`, pickup events from `delivery_pickup_status_history`, and transit/completion events from `delivery_status_history`; it does not create duplicate event records.
- Access requires a kitchen, driver, or admin JWT. A driver may view only an assigned delivery, a kitchen may view deliveries for its own orders, and an admin may view any delivery. Drivers must be verified; unrelated roles receive `403`, and unknown delivery IDs receive `404`.
- Events include their status, timestamp, notes, and actor where available. Assignment confirmation is shown as `DELIVERY_ASSIGNED`; a separate driver acceptance event is not supported by the assignment workflow.
- Kitchen and driver dashboards show completed and pending stages, current status, last update, and permitted driver details. The timeline refreshes every 30 seconds and cancels its timer and in-flight request when it unmounts. Labels follow the existing English/Telugu language setting.
- No database migration is required; the timeline reuses the existing delivery and status-history structures.

### Driver Dashboard

`/dashboard/driver` loads the current driver profile and availability from `/api/drivers/profile` and `/api/drivers/availability`, and displays delivery counts from assigned `/api/deliveries` records. Driver earnings are omitted because the API has no driver payout source. Pending drivers can review and edit their profile and availability, while backend verification middleware blocks delivery listing and actions until their profile is verified.

### Driver Registration API

`POST /api/drivers/register` publicly registers a driver and returns the existing JWT and HTTP-only auth cookie on success. The backend always assigns the `driver` role; submitted accounts start with `verification_status: "pending"` and `verified: false`.

Required JSON fields: `full_name`, `phone`, `email`, `password` (at least 8 characters), `vehicle_type`, `vehicle_registration`, `license_number`, and `village_or_city`. A successful request returns HTTP `201` with `{ message, token, user, verification_status }`. Invalid fields return `400`; duplicate email, driver phone, or licence returns `409`. Passwords are bcrypt hashed and account/profile writes are transactional.

Existing databases should apply `backend/database/migration_052_driver_registration.sql` after migration 051. It adds case-insensitive email uniqueness and normalized phone uniqueness for driver accounts. Fresh databases receive these indexes from `schema.sql`.

---

## Database Schema Diagram (PostgreSQL)

```mermaid
erDiagram
    users ||--o{ produce_listings : "lists harvest"
    users ||--o{ orders : "places (kitchen)"
    users ||--o{ orders : "delivers (driver)"
    orders ||--|{ order_items : "contains"
    produce_listings ||--o{ order_items : "fulfilled from"
    orders ||--|| deliveries : "tracked by"
    deliveries ||--o{ delivery_status_history : "status audit"
    deliveries ||--o| delivery_proofs : "completion evidence"
    orders ||--|{ payouts : "splits into"
    users ||--o{ payouts : "receives (farmer)"
    users ||--o| driver_profiles : "has driver profile"

    users {
        serial id PK
        varchar name
        varchar name_te
        varchar email UK
        varchar password_hash
        varchar role "kitchen | farmer | driver | admin"
        varchar village_or_area
        varchar village_te
        varchar business_name
        varchar upi_id
        varchar gstin
        numeric distance_km
        numeric rating
    }

    driver_profiles {
        int driver_id PK, FK
        varchar vehicle_type
        varchar vehicle_registration UK
        varchar license_number UK
        varchar availability_status
        varchar verification_status
        int verified_by FK
        timestamptz verified_at
    }

    produce_listings {
        serial id PK
        int farmer_id FK
        varchar name_en
        varchar name_te
        varchar category "Leafy Greens | Vegetables | Root Veg | Fruits | Spices"
        numeric available_kg
        numeric price_per_kg
        numeric mandi_price_per_kg
        int freshness_score
        date harvest_date
        varchar status "active | sold_out | archived"
    }

    orders {
        serial id PK
        varchar order_code UK
        int kitchen_id FK
        int driver_id FK
        varchar delivery_slot
        varchar status "Harvested | Quality Checked | In Transit | Delivered"
        numeric subtotal_inr
        numeric gst_inr
        numeric delivery_fee_inr
        numeric total_inr
        numeric mandi_savings_inr
        numeric total_weight_kg
        boolean farmer_ready
    }

    order_items {
        serial id PK
        int order_id FK
        int produce_id FK
        int farmer_id FK
        varchar crop_name_en
        varchar crop_name_te
        numeric quantity_kg
        numeric unit_price_inr
        numeric line_total_inr
        boolean farmer_ready
    }

    deliveries {
        serial id PK
        int order_id FK
        int driver_id FK
        varchar pickup_status
        varchar delivery_status
        timestamptz delivery_status_updated_at
        varchar route_name
        varchar crate_code
        numeric cold_chain_temp_c
        numeric expected_weight_kg
        numeric actual_pickup_weight_kg
        boolean pickup_verified
        boolean dropoff_verified
    }

    delivery_status_history {
        bigint id PK
        int delivery_id FK
        varchar previous_status
        varchar new_status
        int updated_by FK
        varchar notes
        timestamptz created_at
    }

    delivery_proofs {
        bigint id PK
        int delivery_id FK, UK
        int driver_id FK
        varchar recipient_name
        varchar confirmation_details
        numeric delivered_quantity_kg
        varchar notes
        timestamptz submitted_at
    }

    payouts {
        serial id PK
        int order_id FK
        int farmer_id FK
        numeric amount_inr
        numeric platform_fee_inr
        numeric net_payout_inr
        varchar upi_id
        varchar upi_ref
        varchar status "Pending | Processing | Settled"
    }

    daily_metrics_history {
        serial id PK
        date metric_date UK
        numeric volume_kg
        numeric gmv_inr
        numeric zero_waste_pct
        int active_routes
    }
```

---

## Local Setup & Running Both Services

### 1. Prerequisites
- **Node.js** `v18+` (tested on `v22.17.1`)
- **PostgreSQL** `14+`

### 2. Clone & Install All Dependencies
```bash
git clone https://github.com/<your-username>/rythukitchen-farm-to-kitchen.git
cd rythukitchen-farm-to-kitchen
npm run install:all
```

### 3. Configure Environment Variables
Create `.env` files from the provided `.env.example` templates:

```bash
# Backend environment
cp backend/.env.example backend/.env

# Frontend environment (Next.js reads .env.local)
cp frontend/.env.example frontend/.env.local
```

Update `backend/.env` with your PostgreSQL credentials (`DATABASE_URL` or `PGHOST`/`PGUSER`/`PGPASSWORD`/`PGDATABASE`) and a strong `JWT_SECRET`.

### 4. Initialize & Seed PostgreSQL
```bash
# Create the database
psql -U postgres -c "CREATE DATABASE farm_to_kitchen;"

# Run schema.sql + seed.sql via Node script
npm run db:init
```

The schema bootstrap includes `driver_profiles`, which stores driver vehicle and license details, availability, and verification state against the existing `users` account. Existing installations can apply the additive, idempotent migration with `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/database/migration_051_driver_module_foundation.sql` (or connect with the configured `PG*` credentials). Driver profiles reference the existing user ID; JWT authentication and the `driver` role guard continue to use `users`.

### 5. Launch Both Backend & Frontend Simultaneously
From the repository root, run a single command powered by `concurrently`:
```bash
npm run dev
```
- **Frontend (Next.js)**: `http://localhost:3000`
- **Backend (Express API)**: `http://localhost:5000/api/health`

---

## Dashboard Previews (Screenshots)

> Replace the placeholder paths below with captured screenshots in `docs/screenshots/` once deployed or captured locally.

### 1. Kitchen / Restaurant Buyer Dashboard (`/dashboard/kitchen`)
- Live Harvest Marketplace with animated category filter pills, Mandi savings comparisons, slide-over bulk cart drawer, order timeline tracker, and printable Digital GST Invoice modal.
![Kitchen Buyer Dashboard](docs/screenshots/kitchen-dashboard.png)

### 2. Farmer Harvest & Payout Dashboard (`/dashboard/farmer`)
- Accessibility-first layout with large tap targets, instant **English / తెలుగు** toggle, quick harvest listing drawer, morning harvest checklist, and animated UPI Earnings & Payout Tracker.
![Farmer Harvest & Payout Dashboard](docs/screenshots/farmer-dashboard.png)

### 3. Cold-Chain Delivery Driver Dashboard (`/dashboard/driver`)
- Step-by-step pickup/drop-off route timeline, farm/kitchen click-to-call controls, digital weigh-in & crate temperature verification, and drop-off POD toggle.
![Cold-Chain Driver Dashboard](docs/screenshots/driver-dashboard.png)

### 4. Admin & Supply Chain Command Center (`/dashboard/admin`)
- Animated KPI bento grid, Recharts daily volume & top crops charts, live logistics stage controls, and instant farmer UPI split-payout triggers.
![Admin Supply Chain Command Center](docs/screenshots/admin-dashboard.png)

---

## Demo Accounts (1-Click Fill on `/login`)
Use the **1-Click Fill Demo Credentials** pills on `/login` or sign in with password `password123`:

| Role | Username | Persona / Village |
| :--- | :--- | :--- |
| **Kitchen Buyer** | `amaravati_kitchen` | Hotel Amaravati Grand, Guntur |
| **Farmer** | `ramesh_farm` | Ramesh Farm, Namburu (`రమేష్ నాయుడు`) |
| **Delivery Driver** | `suresh_driver` | Suresh Logistics, AP07 |
| **Admin** | `jagadish_admin` | Platform Command Center |
