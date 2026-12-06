# LabSync AI

**Intelligent Laboratory Resource Management Platform**

LabSync AI is a full-stack web application for managing scientific laboratory resources — equipment inventory, conflict-free booking, scheduling, maintenance tracking, and AI-powered experiment matching. Built for universities, research institutes, and multi-user labs.

## Features

- **Role-based access** — Researcher, Lab Administrator, and Maintenance Technician roles with Firebase Auth
- **Equipment inventory** — Searchable catalog with specs, locations, status, and images
- **Smart booking** — Atomic conflict prevention using Firestore transactions and 30-minute slot locks
- **Interactive calendar** — Day, week, and month views with filters
- **AI assistant** — Gemini-powered natural-language equipment recommendations via `/api/ai/assistant`
- **Analytics** — Booking trends, utilization charts, and equipment health metrics (Recharts)
- **Maintenance management** — Fault reports, service scheduling, and work orders
- **Waitlist & notifications** — Auto waitlisting for busy equipment and in-app alerts
- **Demo data** — One-click sample dataset for trying the app

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| Backend | Express (integrated with Vite dev server) |
| Database | Firebase Firestore |
| Auth | Firebase Authentication (Google Sign-In) |
| AI | Google Gemini (`@google/genai`) |
| Charts | Recharts |
| 3D | Three.js |

## Project Structure

```
├── server.ts                  # Express server + API routes + Vite integration
├── firestore.rules            # Firestore security rules
├── firebase-applet-config.json # Firebase client config
├── firebase-blueprint.json    # Firestore schema blueprint
├── security_spec.md           # Authorization model documentation
└── src/
    ├── App.tsx                # Root component & routing
    ├── components/            # UI views (Dashboard, Calendar, Booking, etc.)
    ├── lib/                   # Firebase setup, booking utils, demo seeding
    ├── services/              # Firestore data access layer
    └── types/                 # TypeScript type definitions
```

## Getting Started

### Prerequisites

- Node.js 20+ (or Bun)
- A Firebase project with Firestore and Google Sign-In enabled

### Setup

1. **Clone the repo and install dependencies:**
   ```bash
   git clone https://github.com/Tanya-garg10/LabSync-AI.git
   cd LabSync-AI
   bun install        # or: npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env`:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   APP_URL="http://localhost:3000"
   ```

3. **Add your Firebase config:**
   Replace `firebase-applet-config.json` with the config from your Firebase project (Project Settings → Your apps → SDK setup).

4. **Deploy Firestore rules** (once):
   ```bash
   firebase deploy --only firestore:rules
   ```

5. **Run the app:**
   ```bash
   bun run dev        # or: npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000)

### Scripts

| Command | Description |
|---|---|
| `bun run dev` / `npm run dev` | Start dev server (Express + Vite, port 3000) |
| `bun run build` / `npm run build` | Production build |
| `bun start` / `npm start` | Serve production build |
| `npm run lint` | TypeScript typecheck (`tsc --noEmit`) |
| `npx eslint firestore.rules` | Lint Firestore security rules |

## Deployment

LabSync AI runs as a single Node.js server — in production it serves the built `dist/` frontend and the `/api/*` routes from the same process. Any Node host works; **Render** or **Railway** are the easiest options.

### Required environment variables

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Google Gemini API key (server-side only) |
| `APP_URL` | Recommended | Your deployed URL, e.g. `https://labsync.onrender.com` |
| `PORT` | Auto | Set automatically by the host |
| `NODE_ENV` | Auto | Set to `production` |

### Deploy on Render (recommended)

**Option A — Blueprint (one-click):**

1. Push this repo to GitHub (already done).
2. Go to [render.com](https://render.com) → **New → Blueprint** → connect your repo.
3. Render reads `render.yaml` and creates the service. When prompted, enter:
   - `GEMINI_API_KEY` — your Gemini API key
   - `APP_URL` — your Render URL (e.g. `https://labsync-ai.onrender.com`; set after first deploy if unknown)
4. Apply and wait for the deploy to finish.

**Option B — Manual:**

1. Go to [render.com](https://render.com) → **New → Web Service** → connect your repo.
2. Use these settings:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment:** Node
3. Under **Environment Variables**, add `GEMINI_API_KEY` and `APP_URL` (use the URL Render gives you, e.g. `https://labsync-ai.onrender.com`).
4. Deploy. First deploy takes a few minutes.

> **Note:** Render's free tier sleeps after inactivity — the first request after idle takes ~30s to wake up.

### Deploy on Railway / any Node host

```bash
npm install
npm run build
NODE_ENV=production GEMINI_API_KEY="..." APP_URL="https://your-domain.com" npm start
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

Then point nginx at `localhost:3000` and set `APP_URL` to your domain.

### Pre-deployment checklist

- [ ] `GEMINI_API_KEY` set as an environment variable (never commit `.env`)
- [ ] Firebase project created; `firebase-applet-config.json` contains your project's config
- [ ] Firestore Security Rules deployed: `firebase deploy --only firestore:rules`
- [ ] Google Sign-In provider enabled in Firebase Console → Authentication
- [ ] `APP_URL` set to your production domain

## Demo Mode

Sign in and, as a **Laboratory Administrator**, click **Load Sample Lab Data** on the dashboard to populate 8 sample instruments, demo users, bookings, maintenance records, and notifications. Use **Clear Demo Data** to reset.

## Firestore Collections

`users` · `equipment` · `bookings` · `bookingSlots` · `maintenanceRecords` · `waitlists` · `notifications` · `meta`

See `security_spec.md` for the authorization model and `firebase-blueprint.json` for the full schema.
