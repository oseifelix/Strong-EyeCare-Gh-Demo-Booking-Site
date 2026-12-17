# Strong Eye Care — Booking Website & Owner Dashboard

Production-ready, zero-monthly-cost web app for **Strong Eye Care**, Anloga
Junction, Kumasi. The UI was imported from the Google Stitch project
**“Strong Eye Care Booking”** (`projects/15895641699895324241`) and is now wired
to Firebase Hosting, Cloud Firestore, Firebase Authentication and a Google Apps
Script email/Sheet webhook.

**Stack:** static HTML + Tailwind CDN + vanilla ES modules, Firebase Spark plan,
Firestore security rules, Google Apps Script (`MailApp` + Sheets). No Cloud
Functions, no App Hosting, no Blaze billing.

![Booking site preview](design/previews/booking-site.png)

## What it does

### Public booking page (`/`)

- All nine Stitch service cards toggle the matching service in the booking
  form's multi-select pills (the two stay in sync in both directions).
- Validates name, email, phone, at least one service, date, and time.
- Clinic hours enforced: **Mon–Fri 08:00–18:00**, **Sat 10:00–16:00**.
  **Sundays are blocked** with a friendly “closed on Sundays” message.
- Saves to Firestore `bookings` with:
  - `status: "pending"`
  - `submittedAt` = Firestore `serverTimestamp()`
  - `submittedAtClient` = exact ISO timestamp for sorting/CSV
- Then calls the configurable Apps Script webhook (fire-and-forget, no-cors) so
  the clinic's Sheet is updated and emails are sent.
- Shows a confirmation card with the requested date/time, services, patient
  contact, and clinic phone **024 284 5206**.
- Disables the submit button and shows a spinner while sending.

### Owner dashboard (`/admin`)

- Protected by Firebase Email/Password authentication. Unauthenticated visitors
  only see the sign-in form.
- Additional `admins/{uid}` allow-list in Firestore prevents self-created Auth
  accounts from reading patient data.
- Live `onSnapshot` list ordered by `submittedAt` descending.
- Working **Today / This Week / This Month / All** filters (based on
  `preferredDate`, using the clinic's `Africa/Accra` calendar).
- Each row shows time sent, preferred date/time, patient name, clickable
  `tel:` / `mailto:` links, service badges, notes, and a status dropdown
  (`pending`, `confirmed`, `completed`, `cancelled`) that updates Firestore.
- **Export to Excel (CSV)** exports the currently filtered view with the exact
  columns `Time Sent, Preferred Date, Preferred Time, Patient Name, Phone,
  Email, Services, Specific Need, Status`, a UTF-8 BOM, proper quoting, and
  formula-injection protection.
- KPI cards for total, pending, confirmed, and today's visits.
- Sign-out returns to the login gate.

### Backend files

- `firestore.rules` — strict public create + admin-only read/update/delete.
- `firestore.indexes.json` — no composite indexes needed.
- `firebase.json` — Hosting (`public/`, clean URLs, `/admin` rewrite), Firestore
  rules/indexes, emulator ports, security headers.
- `apps-script-email-handler.gs` — paste into Apps Script; appends rows to a
  Google Sheet and sends patient + clinic emails via `MailApp`.
- `scripts/seed-emulator.js` — local demo admin + sample bookings.
- `scripts/verify-site.js` — end-to-end browser verification.

## Quick start

### Just preview the UI

```bash
npm run dev
```

Open <http://localhost:4173>. Until Firebase is configured, the form shows a
friendly “call the clinic” notice instead of accepting bookings.

### Full local development (no Firebase project needed)

Requires Java 21+ for the Firestore emulator.

```bash
npm run emulators     # terminal 1
npm run seed          # terminal 2, once the emulators are up
npm run dev           # terminal 2
```

- Booking page: <http://localhost:4173/?emulators=1>
- Dashboard: <http://localhost:4173/admin?emulators=1>
- Emulator owner login: `owner@strongeyecare.com.gh` / `StrongEye#2026`

### Automated checks

With the emulators running and seed data loaded:

```bash
npm run verify
```

Checks mobile layout, Sunday blocking, service sync, a real Firestore booking,
the auth gate, live dashboard rows, filters, CSV export, status updates and
sign-out. Refreshes `design/previews/`.

## Production deployment

Follow **[SETUP.md](SETUP.md)**. At a high level:

1. Create Firebase project **Strong Eye Care** (suggested ID
   `strong-eye-care-gh`).
2. Register a Web app and paste the config into `public/config.js`.
3. Enable Email/Password Auth and create the owner user.
4. Create Firestore (production mode) and the `admins/{owner-uid}` document.
5. `npm run deploy`.
6. Create the Google Sheet + Apps Script webhook, paste its `/exec` URL into
   `public/config.js`, and redeploy.
7. Test a booking end to end.

No billing upgrade, Cloud Functions, or paid subscriptions are required.

## Project layout

```
.
├── public/                         Deployed static site
│   ├── index.html                  Booking page
│   ├── admin.html                  Owner dashboard (/admin)
│   ├── config.js                   Firebase web config + webhook + clinic details
│   ├── robots.txt
│   └── js/
│       ├── firebase.js             Firebase init + emulator switch
│       ├── shared.js               Services, clinic hours, date/CSV helpers
│       ├── booking.js              Public booking flow
│       └── admin.js                Auth, live bookings, filters, CSV
├── design/                         Stitch design system + rendered previews
│   ├── DESIGN.md
│   ├── manifest.json
│   ├── components/*.html
│   └── previews/*.png
├── scripts/
│   ├── serve.js                    Local static server
│   ├── seed-emulator.js            Emulator demo data
│   └── verify-site.js              End-to-end verification
├── firebase.json
├── .firebaserc
├── firestore.rules
├── firestore.indexes.json
├── apps-script-email-handler.gs
├── SETUP.md
└── package.json
```

## Design system

Exported from Stitch **“Strong Eye Care - Design System”**:

- `design/DESIGN.md` — colors, typography, spacing, motion, voice.
- `design/components/` — badge, button, card, input-field, table sticker sheets.
- `design/manifest.json` — raw component/token manifest.
- `design/previews/` — booking page, login screen, owner dashboard screenshots.

Core tokens: white `#FFFFFF`, ice blue `#F4F8FB`, deep navy `#0F2942`, medical
blue `#1A73E8`, trust teal `#0D9488`, primary `#005BC0`; PT Serif / PT Sans /
PT Mono; 6–24 px radii; 4/8 px spacing rhythm.

## Local-only changes from the original Stitch screens

- Links rewritten to clean routes `/` and `/admin`.
- Header CTA shortens to **Book** below 640 px to prevent overflow at 390 px.
- Inline SVG favicon added.
- Stitch demo/localStorage dashboards replaced with Firebase Auth + Firestore.
- Mock data replaced by emulator seed data for development only.

> The original Stitch export is preserved in `design/` and the screen IDs are
> recorded in `.stitch.json` for future re-syncs.
