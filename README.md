# Vela Appointments

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111827)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Capacitor iOS](https://img.shields.io/badge/Capacitor-iOS%208-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![Security Policy](https://img.shields.io/badge/Security-Policy-10B981)](./SECURITY.md)

**Vela Appointments** is a full-stack specialist consultation scheduling platform for web and iOS. Designed for medical, legal, architectural, and wellness practices, it combines conflict-free slot locking, an interactive monthly planner, multi-theme glassmorphism surfaces, automated email confirmations, `.ics`/`.csv` exports, and 1-hour pre-session reminders.

---

## Core Features

- **Specialist Directory & Detail Profiles**: Browse vetted specialists by domain (`Healthcare`, `Legal & Wealth`, `Architecture`, `Wellness`), consultation mode (`In-Person Studio`, `Encrypted Video`, `Priority Phone`), credentials, packages, and interactive pre-visit prep checklists.
- **Conflict-Free Specialist Booking Flow**: 3-step booking experience with real-time taken-slot detection, verified Google sign-in gating, BDT consultation fee summary, and instant confirmation receipts.
- **Interactive Calendar & Live Digital Clock**: Monthly availability planner with day badges, live timezone-selectable digital clock (`Asia/Dhaka`, `America/Los_Angeles`, `America/New_York`, `Europe/London`, `Asia/Tokyo`, or local device time), and instant open-slot booking.
- **1-Hour Reminder Scheduler (iOS & Web)**: Built with Capacitor Local & Push Notifications plus a web foreground toast fallback to remind users 60 minutes prior to scheduled appointments, with per-appointment mute controls.
- **Automated Email Confirmations**: Server-side Nodemailer service supporting custom SMTP (`SMTP_HOST` / `SMTP_SERVICE`) or Ethereal sandbox testing with HTML + plain-text booking and cancellation emails.
- **Portable Calendar & Ledger Exports**: One-click `.ics` calendar file generation (Apple Calendar, Google Calendar, Outlook) and `.csv` appointment history export.
- **Gesture-Driven Navigation Stack**: True page history stack supporting back-button navigation, left-edge swipe-to-go-back gestures, and a confirmation modal before exiting from the Home screen.
- **Adaptive Multi-Theme Glassmorphism UI**: Switch seamlessly across 6 curated palettes (`Dark Red`, `Black`, `Classic Green`, `Light Aqua`, `Brown`, `Light Yellow`) and 3 surface finishes (`Liquid`, `Glass`, `Solid`), paired with AOS scroll animations, dual scroll-top/scroll-bottom controls, and a scroll-responsive floating navbar island with live search.
- **Transparent Public Client Feedback**: Verified clients can submit ratings and reviews linked to their booking reference.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion, AOS, Lucide Icons |
| **Backend API** | Node.js, Express 4, Nodemailer, Token Verification |
| **Cloud Auth & Sync** | Cloud Authentication (Google Sign-In), Cloud NoSQL Database & Rules |
| **Mobile (iOS)** | Capacitor 8 (`@capacitor/app`, `@capacitor/local-notifications`, `@capacitor/push-notifications`, `@capacitor/haptics`, `@capacitor/status-bar`) |

---

## Project Structure

```text
.
├── server.ts                       # Express API server & Vite SSR/SPA middleware
├── server/
│   └── emailService.ts             # Nodemailer confirmation & cancellation mailer
├── src/
│   ├── App.tsx                     # Root application state, routing stack, sync & resilient API client
│   ├── components/                 # Navbar island, calendar, digital clock, feedback, scroll & modals
│   ├── views/                      # Home, Explore, Specialist Detail, Booking, Appointments, Calendar, Profile
│   ├── hooks/                      # Navigation history stack & scroll direction hooks
│   ├── services/                   # Cloud booking & feedback persistence helpers
│   ├── utils/                      # Theme tokens, notification scheduler, .ics/.csv export, Capacitor bridge
│   └── data/                       # Specialist directory catalog
├── public/                         # Static images & push service worker
├── firestore.rules                 # Strict schema-validated database access rules
├── security_spec.md                # Security invariants & test specification
├── capacitor.config.ts             # iOS & native plugin configuration
├── .env.example                    # Safe environment variable template
├── SECURITY.md                     # Security & credential hygiene policy
└── LICENSE                         # MIT License
```

---

## Getting Started

### Prerequisites

- **Node.js** `20+` (or `22+` recommended)
- **npm** or **bun**
- *(Optional for iOS builds)* **Xcode** and **CocoaPods** on macOS

### Installation & Local Development

1. **Clone the repository**
   ```bash
   git clone https://github.com/raihan243026/dio-appoints.git
   cd dio-appoints
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` to configure optional SMTP credentials (`SMTP_USER`, `SMTP_PASS`) or deployment overrides. **Never commit `.env` to Git.**

4. **Start the full-stack dev server (port 3000)**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

### Production Build & Deployment

- **Build static frontend bundle (`dist/`)**
  ```bash
  npm run build
  ```
- **Run full-stack Express + production static server**
  ```bash
  npm start
  ```
- **Static hosting (e.g., Cloudflare Pages / Vercel)**: Because `firebase-applet-config.json` is excluded from Git via `.gitignore`, add the `VITE_FIREBASE_*` keys from `.env.example` into your hosting dashboard's **Environment Variables** before deploying. Set `VITE_API_BASE_URL` if pointing to a separate Express backend, or let the built-in client sync directly.

### Capacitor iOS Build

```bash
npm run cap:sync
npm run cap:open:ios
```

---

## Security & Secret Management

- Private credentials (`SMTP_PASS`, `SMTP_USER`, `ADMIN_EMAIL`) and client configuration files (`firebase-applet-config.json`, `.env`) are excluded from version control via `.gitignore`.
- Database access rules in [`firestore.rules`](./firestore.rules) enforce authenticated, email-verified ownership (`ownerUid == request.auth.uid`), field-level validation, immutable identifiers, and default-deny fallback rules. See [`SECURITY.md`](./SECURITY.md) for details.

---

## License

This project is licensed under the **MIT License** — see the [`LICENSE`](./LICENSE) file for full details.
