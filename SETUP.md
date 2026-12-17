# Strong Eye Care — Setup & Deployment

The app is built. This guide takes you from "no Firebase project yet" to a live,
zero-monthly-cost deployment on the Firebase **Spark** (free) plan plus a Google
Apps Script webhook.

There is **no build step**, no Cloud Functions, no App Hosting, and no Blaze
billing. The site is static HTML/CSS/JS in `public/`.

---

## What you will create

| # | Service | Purpose | Cost |
|---|---------|---------|------|
| 1 | Firebase project | Hosting, Firestore, Auth | Spark (free) |
| 2 | Firestore database | Stores `bookings` | Spark quota |
| 3 | Firebase Authentication | Owner email/password login | Free |
| 4 | Google Sheet + Apps Script | Booking log + confirmation emails | Free (Gmail quota) |
| — | No Cloud Functions, no Blaze | — | — |

**Suggested Firebase project name:** `Strong Eye Care`
**Suggested project ID:** `strong-eye-care-gh`

Project IDs are globally unique. If that one is taken, use
`strong-eye-care-kumasi` or another suffix. If you choose a different ID, update
`.firebaserc` — the Firebase web config you copy in Step 2 will also carry the
matching ID automatically.

---

## Step 1 — Create the Firebase project

1. Go to <https://console.firebase.google.com/> and sign in with the clinic's
   Google account.
2. **Add project**.
3. Project name: **Strong Eye Care**.
4. Accept the generated project ID if it is `strong-eye-care-gh`, or write down
   the ID you choose.
5. Google Analytics is optional. You can disable it; this app does not use it.
6. Click **Create project**.

> Stay on the Spark plan. Do not click "Upgrade" or enable billing. Everything
> below fits the free tier at clinic scale.

---

## Step 2 — Register the web app and paste the config

1. On the project overview, click the **`</>`** (Web) icon.
2. App nickname: **Strong Eye Care Website**.
3. Do **not** enable Firebase Hosting from this dialog.
4. Click **Register app**.
5. Copy the `firebaseConfig` values shown.
6. Open `public/config.js` and replace the placeholders:

```js
export const firebaseConfig = {
  apiKey: "...",                 // from Firebase
  authDomain: "...",             // from Firebase
  projectId: "...",              // from Firebase
  storageBucket: "...",          // from Firebase
  messagingSenderId: "...",      // from Firebase
  appId: "...",                  // from Firebase
};
```

These are public identifiers, not secrets. Firestore rules protect the data.

7. If your project ID is not `strong-eye-care-gh`, update `.firebaserc`:

```json
{
  "projects": {
    "default": "YOUR_PROJECT_ID"
  }
}
```

---

## Step 3 — Enable owner sign-in

1. Firebase console → **Build → Authentication → Get started**.
2. **Sign-in method** tab → **Email/Password** → Enable. Leave "Email link"
   disabled. Save.
3. **Users** tab → **Add user**.
4. Enter the owner's email address and a strong password. Save.
5. Copy the new user's **UID** (the long string in the User UID column). You need
   it in Step 4.

The app has no public sign-up screen. Create the owner account here; the
`/admins/{uid}` document created in Step 4 is what actually grants dashboard
access.

---

## Step 4 — Create Firestore and authorise the owner

1. Firebase console → **Build → Firestore Database → Create database**.
2. Choose **Production mode** (the repo's rules replace the default deny).
3. Location: choose a region close to Ghana. `europe-west1` is a common choice;
   pick the closest location shown. **This cannot be changed later.**
4. Click **Create**.

### Create the admin allow-list document (important)

The rules do **not** trust every Firebase account. They require an
`admins/{uid}` document, because Firebase's public web API otherwise lets
anyone create an account and would expose patient data under a simple
`request.auth != null` rule.

1. Firestore → **Start collection**.
2. Collection ID: `admins`.
3. Document ID: paste the owner's **UID** from Step 3.
4. Add fields:
   - `email` (string): the owner's email address
   - `role` (string): `owner`
5. Save.

If you later add another staff member, create their Auth user and a matching
`admins/{their-uid}` document. Remove the document to revoke access.

---

## Step 5 — Deploy the site, rules and indexes

From the project folder:

```bash
npm install
npx firebase-tools login
npx firebase-tools use strong-eye-care-gh
npm run deploy
```

Replace `strong-eye-care-gh` with your actual project ID if you chose a
different one. `use` points this folder at that Firebase project; `.firebaserc`
already contains the suggested ID as the default alias. After the first
selection you can simply run `npm run deploy`.

`npm run deploy` deploys:

- `public/` to Firebase Hosting
- `firestore.rules`
- `firestore.indexes.json`

Your site will be at:

- **Booking page:** `https://YOUR_PROJECT_ID.web.app/`
- **Owner dashboard:** `https://YOUR_PROJECT_ID.web.app/admin`

The dashboard will show the login screen until the owner signs in.

> When Firebase asks for the Hosting public directory during a manual
> `firebase init`, choose `public`. The repo's `firebase.json` is already
> configured, so prefer this repo's file and do not overwrite it.

---

## Step 6 — Set up the Google Apps Script webhook

This adds the Google Sheet log and confirmation emails. Firestore remains the
source of truth.

1. On the clinic's Google account, create a new Google Sheet, e.g.
   **Strong Eye Care Bookings**.
2. Rename the first tab to **Bookings** (or update `SHEET_NAME` in the script).
3. In the Sheet: **Extensions → Apps Script**.
4. Delete the placeholder `Code.gs`, paste the entire contents of
   [`apps-script-email-handler.gs`](apps-script-email-handler.gs), and save.
5. Edit `CONFIG` at the top of the script:
   - `CLINIC_EMAIL` — the inbox that should receive new-booking alerts.
   - `CLINIC_PHONE`, `CLINIC_ADDRESS` — verify these.
   - `DASHBOARD_URL` — optional, e.g. `https://YOUR_PROJECT_ID.web.app/admin`.
   - `SHEET_ID` — leave blank because the script is bound to the Sheet.
6. **Deploy → New deployment → Web app**.
   - Description: `Strong Eye Care booking webhook`
   - **Execute as:** Me
   - **Who has access:** Anyone
7. Click **Deploy**, then authorise the requested Google Sheets and Gmail
   permissions. (For your own script, you may see "Google hasn't verified this
   app"; use Advanced → Go to project.)
8. Copy the **Web app URL**. It must end in **`/exec`**, not `/dev`.
9. Open the `/exec` URL in a browser. You should see:

```json
{"ok":true,"service":"Strong Eye Care booking webhook"}
```

10. Paste that URL into `public/config.js`:

```js
export const APPS_SCRIPT_WEBHOOK_URL = "https://script.google.com/macros/s/.../exec";
```

11. Redeploy Hosting:

```bash
npm run deploy
```

### Updating the Apps Script later

Edit the code, then **Deploy → Manage deployments → pencil icon → Version: New
version → Deploy**. The `/exec` URL stays the same. If you create a brand-new
deployment instead, update `APPS_SCRIPT_WEBHOOK_URL` and redeploy Hosting.

### Email notes

- MailApp sends from the Google account that owns the script, usually a
  `@gmail.com` address. Patient emails may occasionally land in spam; the
  subject and content are branded.
- Free Gmail typically allows around **100 recipients/day** through MailApp.
  Each booking sends two emails (patient + clinic), so plan for roughly 50
  bookings/day before hitting that quota.
- If email sending fails, the booking is still saved in Firestore. Check
  **Apps Script → Executions** for the error.
- The webhook URL is public by design. Do not post it publicly. Firestore write
  access is also public (patients must be able to book); the security rules
  validate the submitted fields.

---

## Step 7 — Test end to end

1. Open the live booking page.
2. Submit a test booking with an email you control, a weekday date, and one or
   more services.
3. Check:
   - Confirmation card shows the date, time, services and clinic phone.
   - Firestore → `bookings` has the document with `status: "pending"` and a
     `submittedAt` server timestamp.
   - Google Sheet has a new row.
   - Patient confirmation email arrives.
   - `CLINIC_EMAIL` receives the new-booking alert.
4. Sign in at `/admin`.
5. Confirm the booking appears, try the **Today / This Week / This Month / All**
   filters, change a status, and export the CSV.
6. Delete the test booking from Firestore when finished.

If the patient email or Sheet row does not appear, Firestore should still have
the booking. The website treats Firestore as source of truth and does not fail
the patient's confirmation if the webhook is down.

---

## Local development

### Plain static preview (no Firebase)

```bash
npm run dev
```

Open <http://localhost:4173>. The booking page loads, but submissions show the
"online booking is temporarily unavailable" notice until `public/config.js`
contains a real Firebase config.

> Do not open `public/index.html` with `file://`. ES modules and clean routes need
> a local server.

### Full local stack with Firebase Emulator Suite

Requires **Java 21+** for the Firestore emulator, and Google Chrome for the
automated checks.

```bash
npm run emulators
```

In a second terminal:

```bash
npm run seed
npm run dev
```

Then open:

- Booking page: <http://localhost:4173/?emulators=1>
- Dashboard: <http://localhost:4173/admin?emulators=1>

Emulator owner login:

```
Email:    owner@strongeyecare.com.gh
Password: StrongEye#2026
```

The seed script creates demo bookings, the emulator Auth user, and the
`admins/{uid}` allow-list document. The data is ephemeral and resets when the
emulator stops.

### Automated verification

With `npm run emulators` running and after `npm run seed`:

```bash
npm run verify
```

The script starts the static server if needed, then drives headless Chrome
through:

- mobile width/overflow check
- Sunday block
- service-card ↔ form sync
- real booking write to Firestore
- login gate, sign-in, live list
- filters
- filtered CSV + BOM + headers + formula-injection protection
- status update
- sign-out

It refreshes the screenshots in `design/previews/`.

---

## Security summary

- **Public create only:** anyone can create a `bookings` document, but only with
  the expected fields, at least one known service, a pending status, and a
  timestamp field. All other collections are denied by default.
- **Admin reads/writes:** require a signed-in Firebase user **and** a matching
  `admins/{uid}` document.
- **No public sign-up UI.** The allow-list is the real gate: an account created
  by calling the Firebase Auth API directly still cannot read patient data
  without an `/admins/{uid}` document.
- **Apps Script/Sheets:** public form text is HTML-escaped in emails and
  neutralised for spreadsheet formulas.
- **CSV:** exported cells are quoted and formula-injection-neutralised.
- **No secrets in the repo:** the Firebase web config is public; the Apps Script
  URL is a capability URL, so keep it private-ish and rotate by creating a new
  deployment if abused.

---

## Free-tier limits to keep in mind

| Service | Spark limit |
|---------|-------------|
| Hosting | 10 GB stored; 360 MB/day transfer |
| Firestore | 1 GiB stored; 50k reads / 20k writes / 20k deletes per day |
| Authentication | Free for email/password at this scale |
| Apps Script MailApp | ~100 recipients/day on free Gmail |

The booking page is about 1 MB because the hero photography is embedded as
base64. That still fits the free Hosting transfer quota for a clinic-sized site,
but avoid unnecessary repeated full-page reloads during testing.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Booking form says online booking is unavailable | Fill in all `firebaseConfig` values in `public/config.js`, then redeploy |
| `auth/operation-not-allowed` | Enable Email/Password in Firebase Authentication |
| Login works, dashboard says "not registered as a clinic admin" | Create `admins/{uid}` in Firestore with the Auth user's UID |
| `Missing or insufficient permissions` | Deploy rules (`npm run deploy`) and confirm the `admins` document exists |
| `/admin` 404 locally | Use `npm run dev` and open `http://localhost:4173/admin` |
| `/admin` 404 in production | Redeploy Hosting; `firebase.json` contains the `/admin` rewrite |
| Firebase deploy says project not found | Update `.firebaserc` or run `npx firebase-tools use <your-project-id>` |
| Emails not arriving | Check Apps Script deployment URL ends in `/exec`, access is "Anyone", and check **Executions** |
| Sheet has no rows | Confirm the script is bound to the Sheet, or set `SHEET_ID`; check Executions |
| CSV opens with odd characters | The export already includes the UTF-8 BOM; open by double-clicking the downloaded `.csv` |
| Emulator won't start | Install Java 21+ and make sure `java -version` works |

---

## Project map

```
.
├── public/
│   ├── index.html                 Booking page
│   ├── admin.html                 Owner dashboard (/admin)
│   ├── config.js                  Firebase web config + Apps Script URL + clinic details
│   ├── robots.txt
│   ├── js/
│   │   ├── firebase.js            Firebase init + emulator switch
│   │   ├── shared.js              Services, hours, date/CSV helpers
│   │   ├── booking.js             Public form logic
│   │   └── admin.js               Auth, Firestore live list, filters, CSV
│   └── ...
├── design/                        Imported Stitch design system + previews
├── scripts/
│   ├── serve.js                   Local static server
│   ├── seed-emulator.js           Demo data + emulator admin
│   └── verify-site.js             End-to-end checks
├── firebase.json                  Hosting + Firestore + emulators
├── .firebaserc                    Project alias
├── firestore.rules                Security rules
├── firestore.indexes.json
├── apps-script-email-handler.gs   Paste into Apps Script
├── SETUP.md                       This file
└── README.md
```
