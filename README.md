# LabSync AI – Intelligent Laboratory Resource Management Platform

**Smarter Labs. Better Research. Zero Scheduling Conflicts.**

LabSync AI is a full-stack scientific laboratory resource management platform built for universities, research institutes, and multi-user laboratories. It unifies equipment inventory, atomic conflict-free booking, interactive scheduling, grounded Gemini AI experiment matching, Recharts utilization analytics, maintenance tracking, smart waitlists, and role-based administration.

**Stack:** React 19 · TypeScript · Vite · Express · Firebase (Auth + Firestore) · Tailwind CSS v4 · Recharts · `@google/genai` · Three.js

---

## Core Modules

1. **Authentication & Role-Based Access Control**
   - Firebase Authentication (Google Sign-In).
   - Three roles enforced in the UI and Firestore Security Rules: `Researcher`, `Laboratory Administrator`, and `Maintenance Technician`.
   - Profile management and admin-approved role elevation workflow.
2. **Researcher & Role Dashboards**
   - Total bookings, upcoming approved reservations, available equipment, pending requests, recent lab activity, recommended instruments, and service alerts.
3. **Equipment Inventory Management**
   - Searchable and filterable catalog of scientific instrumentation with unique equipment codes, locations, technical specs, operating instructions, booking duration limits, service dates, usage hours, and maintenance history.
   - Full Create / Edit / Delete capabilities for Laboratory Administrators.
4. **Smart Booking Engine (Atomic Conflict Prevention)**
   - Validates start/end times, duration bounds, and equipment operational status (`Available` / `In Use` vs `Under Maintenance` / `Offline`).
   - Prevents overlapping approved bookings via deterministic 30-minute `bookingSlots` lock documents claimed inside a Firestore `runTransaction`.
   - Enforces non-self-approval in Firestore Security Rules.
5. **Interactive Laboratory Calendar**
   - Day, Week, and Month views with equipment and status filters, color-coded reservation blocks, availability indicators, and clickable booking inspection.
6. **LabSync Assistant (Grounded Gemini API)**
   - Server-side `/api/ai/assistant` route powered by `@google/genai` (`gemini-4-hydrogen`).
   - Matches natural-language experiment requirements strictly against live Firestore `equipment` and `bookings` records, explicitly distinguishing advisory recommendations from confirmed reservations.
7. **Utilization Analytics**
   - Live Recharts visualizations (`AreaChart`, `BarChart`, `PieChart`) computed directly from Firestore records: booking trends over time, usage hours vs maintenance thresholds, peak booking hours, status distribution, most booked, and least utilized equipment.
8. **Maintenance & Equipment Health**
   - Fault reporting (all roles), service scheduling, technician work order progression, usage-hour threshold maintenance recommendations, and transparent health scoring.
9. **Smart Waitlist & Notifications**
   - Duplicate-free deterministic waitlist queue (`{equipmentId}_{date}_{userId}`), admin slot-availability dispatch, and real-time in-app notifications.

---

## Firestore Data Architecture

- `/users/{userId}` — Private user profiles & RBAC role assignments (isolated to owner & admins).
- `/equipment/{equipmentId}` — Scientific instrument inventory and operational metrics.
- `/bookings/{bookingId}` — Reservation requests and approval lifecycle states.
- `/bookingSlots/{slotId}` — Atomic 30-minute lock documents (`{equipmentId}_{date}_{slotIndex}`) preventing double-bookings.
- `/maintenanceRecords/{recordId}` — Fault reports, calibrations, and scheduled service logs.
- `/waitlists/{waitlistId}` — Deterministic waitlist entries (`{equipmentId}_{date}_{userId}`).
- `/notifications/{notificationId}` — User-scoped real-time notifications.
- `/meta/{docId}` — Demo dataset state sentinel.

Security rules live in `firestore.rules` (see `security_spec.md` for the authorization model and `firebase-blueprint.json` for the schema blueprint).

---

## Local Setup & Running

### Prerequisites

- Node.js 20+ (or Bun)
- A Firebase project with Firestore enabled

### Steps

1. **Install dependencies** (Bun or npm — `bun.lock` is the committed lockfile):
   ```bash
   bun install
   # or: npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set:
   - `GEMINI_API_KEY` — required for the LabSync Assistant (server-side only; never expose it in frontend bundles).
   - `APP_URL` — optional; the public URL of the deployment (used for self-referential links).

   Firebase client configuration resides in `firebase-applet-config.json` — replace it with your own project's config.
3. **Deploy Firestore Security Rules** (once per project):
   ```bash
   firebase deploy --only firestore:rules
   ```
   Or paste `firestore.rules` into the Firebase Console → Firestore → Rules.
4. **Run development server** (Express + Vite integrated, port `3000`):
   ```bash
   bun run dev
   # or: npm run dev
   ```
   Open http://localhost:3000
5. **Build for production:**
   ```bash
   bun run build
   bun start
   # or: npm run build && npm start
   ```
6. **Typecheck & lint:**
   ```bash
   npm run lint              # tsc --noEmit (TypeScript typecheck)
   npx eslint firestore.rules  # lint Firestore security rules
   ```

> **Note:** If Firestore queries fail with a `FAILED_PRECONDITION` / missing-index error, create the required composite indexes via the link in the error message or the Firebase Console → Firestore → Indexes.

---

## Demo Data Workflow

Once signed in as a Laboratory Administrator, use **Load Sample Lab Data** on the Dashboard to populate 8 sample scientific instruments, demo researchers/technicians, reservations across statuses, maintenance records, waitlist entries, and notifications. Click **Clear Demo Data** at any time to remove all `isDemo: true` records and transition to live institutional records.
