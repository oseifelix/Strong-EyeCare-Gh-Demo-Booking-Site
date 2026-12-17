/**
 * End-to-end verification against the Firebase Emulator Suite.
 *
 * Prerequisites (in separate terminals):
 *   1. npm run emulators
 *   2. npm run seed
 *   3. npm run verify
 *
 * `verify` starts the static preview server itself if port 4173 is free.
 */
const { chromium } = require("playwright-core");
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PREVIEW = "http://localhost:4173";
const AUTH_EMAIL = process.env.SEED_ADMIN_EMAIL || "owner@strongeyecare.com.gh";
const AUTH_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "StrongEye#2026";

const delays = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter(Boolean);
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error("Chrome or Edge not found. Set CHROME_PATH.");
  return found;
}

function clinicTodayUtc() {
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

function addDays(date, days) {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function dateInput(date) {
  return date.toISOString().slice(0, 10);
}

function nextWeekday(offset) {
  let date = addDays(clinicTodayUtc(), offset);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date = addDays(date, 1);
  }
  return date;
}

function nextSunday() {
  let date = clinicTodayUtc();
  while (date.getUTCDay() !== 0) date = addDays(date, 1);
  return date;
}

async function isReachable(url) {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

async function ensureStaticServer() {
  if (await isReachable(`${PREVIEW}/`)) return null;
  const child = spawn(process.execPath, [path.join(ROOT, "scripts", "serve.js")], {
    cwd: ROOT,
    stdio: "ignore",
  });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await delays(150);
    if (await isReachable(`${PREVIEW}/`)) return child;
  }
  child.kill();
  throw new Error("Could not start the static preview server on port 4173.");
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function downloadCsv(page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#export-csv-btn"),
  ]);
  const target = path.join(os.tmpdir(), `sec-verify-${Date.now()}.csv`);
  await download.saveAs(target);
  const buffer = fs.readFileSync(target);
  fs.unlinkSync(target);
  return { text: buffer.toString("utf8"), buffer, name: download.suggestedFilename() };
}

(async () => {
  const previewServer = await ensureStaticServer();
  if (!(await isReachable("http://127.0.0.1:8080/"))) {
    throw new Error(
      "Firestore emulator is not reachable on 8080. Run `npm run emulators` first."
    );
  }
  if (!(await isReachable("http://127.0.0.1:9099/"))) {
    throw new Error(
      "Auth emulator is not reachable on 9099. Run `npm run emulators` first."
    );
  }

  const browser = await chromium.launch({
    executablePath: chromePath(),
    headless: true,
  });

  const testName = `Playwright Check ${Date.now().toString().slice(-6)}`;
  const testEmail = `playwright+${Date.now()}@example.com`;
  const appointmentDate = nextWeekday(2);
  const appointmentDateValue = dateInput(appointmentDate);
  const sundayValue = dateInput(nextSunday());
  const todayValue = dateInput(clinicTodayUtc());
  const problems = [];

  try {
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await mobile.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
    page.on("response", (response) => {
      if (response.status() >= 400) {
        problems.push(`HTTP ${response.status()}: ${response.url()}`);
      }
    });

    await page.goto(`${PREVIEW}/?emulators=1`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(
      () => document.getElementById("booking-config-notice")?.hidden === true,
      null,
      { timeout: 30000 }
    );
    await delays(1000);

    const metrics = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    if (metrics.innerWidth !== 390 || metrics.scrollWidth !== 390) {
      problems.push(
        `mobile overflow: innerWidth=${metrics.innerWidth} scrollWidth=${metrics.scrollWidth}`
      );
    }

    // Sunday guard.
    await page.fill("#visit-date", sundayValue);
    await delays(200);
    const sundayHint = await page.locator("#date-hours-hint").innerText();
    if (!/closed on sundays/i.test(sundayHint)) {
      problems.push(`Sunday hint missing: ${sundayHint}`);
    }
    if (!(await page.locator("#visit-time").isDisabled())) {
      problems.push("Sunday should disable the time selector.");
    }

    // Service cards and pills stay in sync.
    await page.locator('.service-card[data-service="Child Eye Care"]').click();
    await page.locator('.service-pill[data-pill-service="DVLA Eye Test"]').click();
    const selectedLabel = await page.locator("#selected-count-label").innerText();
    if (selectedLabel !== "2 selected") {
      problems.push(`service sync count wrong: ${selectedLabel}`);
    }
    const cardPressed = await page
      .locator('.service-card[data-service="Child Eye Care"]')
      .getAttribute("aria-pressed");
    const pillPressed = await page
      .locator('.service-pill[data-pill-service="Child Eye Care"]')
      .getAttribute("aria-pressed");
    if (cardPressed !== "true" || pillPressed !== "true") {
      problems.push("service card and pill are not in sync.");
    }

    await page.screenshot({
      path: path.join(ROOT, "design", "previews", "booking-site.png"),
      fullPage: true,
    });

    // Complete a real booking through the Firestore emulator.
    await page.fill("#visit-date", appointmentDateValue);
    await page.locator("#visit-date").evaluate((element) => {
      element.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await delays(250);
    await page.selectOption("#visit-time", "10:30 AM");
    await page.fill("#patient-name", testName);
    await page.fill("#patient-email", testEmail);
    await page.fill("#patient-phone", "024 000 1111");
    await page.fill("#patient-notes", "Automated end-to-end verification booking.");
    await page.click("#booking-submit-btn");
    await page.locator("#booking-confirmation").waitFor({ state: "visible", timeout: 20000 });
    const confirmation = await page.locator("#confirmation-summary").innerText();
    if (!confirmation.includes(testName) || !confirmation.includes("024 284 5206")) {
      problems.push(`confirmation text incomplete: ${confirmation}`);
    }

    // Admin: sign-in gate first.
    const desktop = await browser.newContext({
      viewport: { width: 1280, height: 1024 },
    });
    const admin = await desktop.newPage();
    admin.on("console", (message) => {
      if (message.type() === "error") problems.push(`admin console: ${message.text()}`);
    });
    admin.on("pageerror", (error) => problems.push(`admin pageerror: ${error.message}`));
    admin.on("response", (response) => {
      if (response.status() >= 400) {
        problems.push(`admin HTTP ${response.status()}: ${response.url()}`);
      }
    });

    await admin.goto(`${PREVIEW}/admin?emulators=1`, {
      waitUntil: "domcontentloaded",
    });
    await admin.locator("#admin-login-view").waitFor({ state: "visible", timeout: 20000 });
    if (await admin.locator("#admin-dashboard-view").isVisible()) {
      problems.push("dashboard should be hidden before authentication.");
    }
    await admin.screenshot({
      path: path.join(ROOT, "design", "previews", "admin-login.png"),
      fullPage: true,
    });

    await admin.fill("#admin-email", AUTH_EMAIL);
    await admin.fill("#admin-password", AUTH_PASSWORD);
    await admin.click("#login-submit-btn");
    await admin.locator("#admin-dashboard-view").waitFor({ state: "visible", timeout: 20000 });
    await admin.locator("#bookings-tbody tr", { hasText: testName }).waitFor({
      state: "visible",
      timeout: 20000,
    });

    const rowCount = await admin.locator("#bookings-tbody tr").count();
    if (rowCount < 6) problems.push(`admin table only has ${rowCount} rows.`);
    if ((await admin.locator('#bookings-tbody a[href^="tel:"]').count()) === 0) {
      problems.push("clickable tel: links are missing.");
    }
    if ((await admin.locator('#bookings-tbody a[href^="mailto:"]').count()) === 0) {
      problems.push("clickable mailto: links are missing.");
    }

    // Filter tabs.
    await admin.locator('[data-filter="Today"]').click();
    await delays(150);
    const todaySelected = await admin
      .locator('[data-filter="Today"]')
      .getAttribute("aria-selected");
    if (todaySelected !== "true") problems.push("Today tab did not activate.");
    const todayRows = await admin.locator("#bookings-tbody tr").count();
    if (todayRows < 1) problems.push("Today filter returned no seeded rows.");

    // Filtered CSV must only contain today's appointments.
    const filteredCsv = await downloadCsv(admin);
    if (!filteredCsv.name.endsWith(".csv")) problems.push("CSV download name is not .csv.");
    if (!filteredCsv.text.startsWith("\uFEFF")) problems.push("CSV is missing the UTF-8 BOM.");
    const filteredRows = parseCsv(filteredCsv.text);
    if (
      filteredRows[0].join("|") !==
      "Time Sent|Preferred Date|Preferred Time|Patient Name|Phone|Email|Services|Specific Need|Status"
    ) {
      problems.push(`CSV headers are wrong: ${filteredRows[0].join("|")}`);
    }
    for (const row of filteredRows.slice(1)) {
      if (row[1] !== todayValue) problems.push(`Today CSV contains ${row[1]}.`);
    }
    if (filteredCsv.text.includes(testName)) {
      problems.push("Today-filtered CSV includes a future test booking.");
    }

    await admin.locator('[data-filter="This Week"]').click();
    await delays(100);
    const weekRows = await admin.locator("#bookings-tbody tr").count();
    await admin.locator('[data-filter="This Month"]').click();
    await delays(100);
    const monthRows = await admin.locator("#bookings-tbody tr").count();
    await admin.locator('[data-filter="All"]').click();
    await delays(100);
    const allRows = await admin.locator("#bookings-tbody tr").count();
    if (!(todayRows <= allRows && weekRows <= allRows && monthRows <= allRows)) {
      problems.push(
        `filter counts exceed All: today=${todayRows} week=${weekRows} month=${monthRows} all=${allRows}`
      );
    }

    const allCsv = await downloadCsv(admin);
    if (!allCsv.text.includes(testName)) {
      problems.push("All CSV is missing the submitted test booking.");
    }
    if (!allCsv.text.includes("Child Eye Care") || !allCsv.text.includes("DVLA Eye Test")) {
      problems.push("All CSV is missing selected services.");
    }

    // Status update through Firestore.
    const testRow = admin.locator("#bookings-tbody tr", { hasText: testName });
    await testRow.locator("select").selectOption("confirmed");
    await admin
      .locator("#csv-toast-text")
      .filter({ hasText: `Status for ${testName} updated to Confirmed` })
      .waitFor({ state: "visible", timeout: 15000 });
    const statusValue = await admin
      .locator("#bookings-tbody tr", { hasText: testName })
      .locator("select")
      .inputValue();
    if (statusValue !== "confirmed") {
      problems.push(`status did not update: ${statusValue}`);
    }

    await admin.click("#csv-toast-close");
    await admin.screenshot({
      path: path.join(ROOT, "design", "previews", "owner-dashboard.png"),
      fullPage: true,
    });

    // Sign out returns to the login gate.
    await admin.click("#sign-out-btn");
    await admin.locator("#admin-login-view").waitFor({ state: "visible", timeout: 15000 });
    if (await admin.locator("#admin-dashboard-view").isVisible()) {
      problems.push("dashboard is still visible after sign-out.");
    }

    await mobile.close();
    await desktop.close();
  } finally {
    await browser.close();
    if (previewServer) previewServer.kill();
  }

  console.log("Booking -> Firestore -> dashboard flow: OK");
  console.log("Filters, CSV BOM/headers/filtering, status update, sign-out: OK");
  console.log(`Problems: ${problems.length ? "\n- " + problems.join("\n- ") : "none"}`);
  if (problems.length) process.exit(1);
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
