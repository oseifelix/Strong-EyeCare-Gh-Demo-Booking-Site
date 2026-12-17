/**
 * Seed the Firebase Emulator Suite with a development admin account and demo
 * bookings. This script never touches production Firebase.
 *
 * Start the emulators first:
 *   firebase emulators:start --only auth,firestore
 * Then:
 *   npm run seed
 *
 * The emulator-only login is:
 *   Email:    owner@strongeyecare.com.gh
 *   Password: StrongEye#2026
 */
const fs = require("fs");
const path = require("path");

const AUTH_HOST = "http://127.0.0.1:9099";
const FIRESTORE_HOST = "http://127.0.0.1:8080";
const AUTH_EMAIL = process.env.SEED_ADMIN_EMAIL || "owner@strongeyecare.com.gh";
const AUTH_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "StrongEye#2026";

function readProjectId() {
  const configPath = path.resolve(__dirname, "..", "public", "config.js");
  const source = fs.readFileSync(configPath, "utf8");
  const match = /projectId:\s*"([^"]+)"/.exec(source);
  return process.env.FIREBASE_PROJECT_ID || (match ? match[1] : "strong-eye-care-gh");
}

const projectId = readProjectId();
const documentsBase = `${FIRESTORE_HOST}/v1/projects/${projectId}/databases/(default)/documents`;

function clinicToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Accra",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return new Date(
    Date.UTC(Number(lookup.year), Number(lookup.month) - 1, Number(lookup.day))
  );
}

function dateInput(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date, days) {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function submittedAt(daysAgo, hour, minute) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString();
}

async function authRequest(pathname, body) {
  const response = await fetch(`${AUTH_HOST}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(json.error?.message || `HTTP ${response.status}`);
    error.code = json.error?.message;
    throw error;
  }
  return json;
}

async function ensureEmulatorUser() {
  try {
    return await authRequest(
      "/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",
      { email: AUTH_EMAIL, password: AUTH_PASSWORD, returnSecureToken: true }
    );
  } catch (error) {
    if (error.code !== "EMAIL_EXISTS") throw error;
    return authRequest(
      "/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",
      { email: AUTH_EMAIL, password: AUTH_PASSWORD, returnSecureToken: true }
    );
  }
}

function fieldsToFirestore(fields) {
  const output = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined) continue;
    if (Array.isArray(value)) {
      output[key] = {
        arrayValue: { values: value.map((item) => ({ stringValue: String(item) })) },
      };
    } else if (value instanceof Date) {
      output[key] = { timestampValue: value.toISOString() };
    } else {
      output[key] = { stringValue: String(value) };
    }
  }
  return output;
}

async function patchDocument(collection, id, fields) {
  const url = `${documentsBase}/${collection}/${id}`;
  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer owner",
    },
    body: JSON.stringify({ fields: fieldsToFirestore(fields) }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Firestore seed failed for ${collection}/${id}: ${response.status} ${text}`);
  }
}

async function main() {
  const user = await ensureEmulatorUser();
  const uid = user.localId;

  await patchDocument("admins", uid, {
    email: AUTH_EMAIL,
    role: "owner",
  });

  const today = clinicToday();
  const demo = [
    {
      id: "demo-1",
      fullName: "Kofi Agyemang",
      email: "kofi.agyemang@gmail.com",
      phone: "024 412 8891",
      services: ["DVLA Eye Test"],
      preferredDate: dateInput(today),
      preferredTime: "10:30 AM",
      specificNeed: "License renewal eye screening",
      status: "pending",
      submittedAt: submittedAt(0, 8, 15),
    },
    {
      id: "demo-2",
      fullName: "Ama Serwaa",
      email: "ama.serwaa@yahoo.com",
      phone: "055 839 2041",
      services: [
        "Comprehensive Eye Examination",
        "Dispensing of Lenses & Frames",
      ],
      preferredDate: dateInput(today),
      preferredTime: "1:00 PM",
      specificNeed: "Blurry distance vision & blue-light frames",
      status: "confirmed",
      submittedAt: submittedAt(0, 9, 2),
    },
    {
      id: "demo-3",
      fullName: "Yaw Boateng",
      email: "y.boateng@knust.edu.gh",
      phone: "020 918 4410",
      services: ["Child Eye Care"],
      preferredDate: dateInput(today),
      preferredTime: "4:00 PM",
      specificNeed: "9-year-old daughter squinting at board",
      status: "confirmed",
      submittedAt: submittedAt(0, 9, 44),
    },
    {
      id: "demo-4",
      fullName: "Efua Darko",
      email: "efua.darko@outlook.com",
      phone: "024 776 3109",
      services: ["Contact Lenses", "Refraction & Vision Testing"],
      preferredDate: dateInput(addDays(today, 1)),
      preferredTime: "11:30 AM",
      specificNeed: "First-time monthly contact lens fitting",
      status: "pending",
      submittedAt: submittedAt(2, 14, 20),
    },
    {
      id: "demo-5",
      fullName: "Nana Kwaku Owusu",
      email: "nkowusu@ashantigroup.com",
      phone: "054 301 7725",
      services: ["Corporate Eye Care"],
      preferredDate: dateInput(addDays(today, 3)),
      preferredTime: "9:30 AM",
      specificNeed: "Annual screening inquiry for 18 office staff",
      status: "confirmed",
      submittedAt: submittedAt(3, 11, 5),
    },
    {
      id: "demo-6",
      fullName: "Beatrice Appiah",
      email: "b.appiah@gmail.com",
      phone: "027 654 1982",
      services: ["Diagnosis of Ocular & Systemic Conditions"],
      preferredDate: dateInput(addDays(today, -10)),
      preferredTime: "10:30 AM",
      specificNeed: "Diabetic retinal checkup (GLICO Insurance)",
      status: "completed",
      submittedAt: submittedAt(12, 16, 10),
    },
  ];

  for (const booking of demo) {
    const { id, ...data } = booking;
    await patchDocument("bookings", id, {
      ...data,
      submittedAt: new Date(data.submittedAt),
      submittedAtClient: data.submittedAt,
      status: data.status,
      specificNeed: data.specificNeed,
    });
  }

  console.log(`Seeded ${demo.length} demo bookings into project "${projectId}".`);
  console.log(`Admin allow-list document: admins/${uid}`);
  console.log(`Emulator owner login: ${AUTH_EMAIL} / ${AUTH_PASSWORD}`);
}

main().catch((error) => {
  console.error(error.message || error);
  console.error(
    "Are the Auth (9099) and Firestore (8080) emulators running? Try: npm run emulators"
  );
  process.exit(1);
});
