# LabSync AI

**Intelligent Laboratory Resource Management Platform**

LabSync AI is a full-stack web application for managing scientific laboratory resources — equipment inventory, conflict-free booking, scheduling, maintenance tracking, and AI-powered experiment matching. Built for universities, research institutes, and multi-user labs.

**No login required** — the app opens straight into a local administrator workspace. All data is stored in the browser (localStorage), so it works fully offline with zero backend configuration.

## Features

- **Role-based views** — Researcher, Lab Administrator, and Maintenance Technician perspectives (switchable preview)
- **Equipment inventory** — Searchable catalog with specs, locations, status, and images
- **Smart booking** — Conflict prevention via deterministic 30-minute slot locks
- **Interactive calendar** — Day, week, and month views with filters
- **AI assistant** — Gemini-powered natural-language equipment recommendations via `/api/ai/assistant` (optional, needs `GEMINI_API_KEY`)
- **Analytics** — Booking trends, utilization charts, and equipment health metrics (Recharts)
- **Maintenance management** — Fault reports, service scheduling, and work orders
- **Waitlist & notifications** — Auto waitlisting for busy equipment and in-app alerts
- **Demo data** — Sample dataset auto-loads on first run; one-click reseed/clear

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| Backend | Express (integrated with Vite dev server) |
| Database | localStorage (via `src/lib/localDb.ts`) |
| Auth | None — single local admin profile |
| AI | Google Gemini (`@google/genai`) — optional |
| Charts | Recharts |
| 3D | Three.js |

## Project Structure

```
├── server.ts                  # Express server + API routes + Vite integration
├── render.yaml                # Render deployment blueprint
├── firebase.rules             # Legacy Firestore rules (not used in local mode)
├── firebase-blueprint.json    # Original Firestore schema blueprint
├── security_spec.md           # Original authorization model docs
└── src/
    ├── App.tsx                # Root component & view routing
    ├── components/            # UI views (Dashboard, Calendar, Booking, etc.)
    ├── lib/
    │   ├── localDb.ts         # localStorage persistence layer
    │   ├── bookingUtils.ts    # Slot math & booking validation
    │   └── seedDemoData.ts    # Demo dataset
    ├── services/labService.ts # Data access layer (local)
    └── types/                 # TypeScript type definitions
```

## Getting Started

### Prerequisites

- Node.js 20+ (or Bun)

### Setup

1. **Clone the repo and install dependencies:**
   ```bash
   git clone https://github.com/Tanya-garg10/LabSync-AI.git
   cd LabSync-AI
   bun install        # or: npm install
   ```

2. **(Optional) Configure the AI assistant:**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env`:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   ```
   Get a key at [aistudio.google.com](https://aistudio.google.com). Without it, everything works except the AI assistant chat.

3. **Run the app:**
   ```bash
   bun run dev        # or: npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) — the dashboard loads immediately with demo data.

### Scripts

| Command | Description |
|---|---|
| `bun run dev` / `npm run dev` | Start dev server (Express + Vite, port 3000) |
| `bun run build` / `npm run build` | Production build |
| `bun start` / `npm start` | Serve production build |
| `npm run lint` | TypeScript typecheck (`tsc --noEmit`) |

## Data & Roles

- All records (`users`, `equipment`, `bookings`, `bookingSlots`, `maintenanceRecords`, `waitlists`, `notifications`, `meta`) live in localStorage under the `labsync_db_*` keys.
- The signed-in identity is a fixed local admin (`local_admin`), so admin features are always available. The role preview switcher in the shell lets you view the UI as Researcher or Technician.
- **Sign out / reset** clears all local data and reloads — use it as a factory reset.
- Data is per-browser: it does not sync across devices.

## Deployment

LabSync AI runs as a single Node.js server — in production it serves the built `dist/` frontend and the `/api/*` routes from the same process. Any Node host works; **Render** or **Railway** are the easiest options.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Optional | Enables the AI assistant (without it, the chat returns a 503 notice) |
| `PORT` | Auto | Set automatically by the host |
| `NODE_ENV` | Auto | Set to `production` |

No database or auth credentials are needed.

### Deploy on Render (recommended)

**Option A — Blueprint (one-click):**

1. Push this repo to GitHub.
2. Go to [render.com](https://render.com) → **New → Blueprint** → connect your repo.
3. Render reads `render.yaml` and creates the service. Enter `GEMINI_API_KEY` if you want the AI assistant (can be skipped otherwise).
4. Apply and wait for the deploy to finish.

**Option B — Manual:**

1. Go to [render.com](https://render.com) → **New → Web Service** → connect your repo.
2. Use these settings:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment:** Node
3. Optionally add `GEMINI_API_KEY` under **Environment Variables**.
4. Deploy. First deploy takes a few minutes.

> **Note:** Render's free tier sleeps after inactivity — the first request after idle takes ~30s to wake up.

### Deploy on Railway / any Node host

```bash
npm install
npm run build
NODE_ENV=production GEMINI_API_KEY="..." npm start
```

The server listens on `0.0.0.0:$PORT` and serves both the API and the SPA.

### Deploy on a VPS (with nginx)

```bash
# On the server
git clone https://github.com/Tanya-garg10/LabSync-AI.git
cd LabSync-AI
npm install
npm run build
# Run with a process manager:
npm install -g pm2
pm2 start npm --name labsync -- start
pm2 save && pm2 startup
```

Then point nginx at `localhost:3000`.

## Demo Mode

On first launch the sample dataset auto-seeds (8 instruments, demo users, bookings across statuses, maintenance records, waitlist entries, notifications). Use **Load Sample Lab Data** / **Clear Demo Data** on the dashboard to reseed or reset.

## Local Collections

`users` · `equipment` · `bookings` · `bookingSlots` · `maintenanceRecords` · `waitlists` · `notifications` · `meta` — stored as JSON arrays in `localStorage` under `labsync_db_<collection>`.
