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

## Demo Mode

Sign in and, as a **Laboratory Administrator**, click **Load Sample Lab Data** on the dashboard to populate 8 sample instruments, demo users, bookings, maintenance records, and notifications. Use **Clear Demo Data** to reset.

## Firestore Collections

`users` · `equipment` · `bookings` · `bookingSlots` · `maintenanceRecords` · `waitlists` · `notifications` · `meta`

See `security_spec.md` for the authorization model and `firebase-blueprint.json` for the full schema.
