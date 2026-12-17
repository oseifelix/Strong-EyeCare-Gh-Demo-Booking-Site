/**
 * Strong Eye Care — booking webhook for Google Apps Script
 * ========================================================
 *
 * WHAT THIS DOES
 *   1. Receives the JSON booking payload posted by the website.
 *   2. Appends the booking to a Google Sheet.
 *   3. Emails an appointment-request confirmation to the patient.
 *   4. Emails a new-booking alert to the clinic owner.
 *
 * SETUP (short version — full steps in SETUP.md)
 *   1. Create a Google Sheet on the clinic's Google account. Name a tab
 *      "Bookings" (or change SHEET_NAME below).
 *   2. Extensions → Apps Script. Delete the placeholder Code.gs and paste this
 *      file's contents.
 *   3. Set CLINIC_EMAIL below to the inbox that should receive new-booking
 *      alerts. Leave SHEET_ID blank when the script is bound to the Sheet.
 *   4. Deploy → New deployment → Web app.
 *        Execute as: Me
 *        Who has access: Anyone
 *      Authorise the requested Sheet + Mail permissions.
 *   5. Copy the Web app URL into public/config.js as APPS_SCRIPT_WEBHOOK_URL.
 *
 * NOTES
 *   - Firestore is the source of truth. If this script is unavailable, the
 *     website still saves the booking and tells the patient it was received.
 *   - MailApp free-Gmail quota is normally 100 recipients/day. Check
 *     https://developers.google.com/apps-script/guides/services/quotas
 *   - Re-deploying: Deploy → Manage deployments → edit the existing deployment
 *     and choose a new version, OR create a new deployment and update the URL
 *     in public/config.js.
 */

const CONFIG = {
  CLINIC_EMAIL: "owner@strongeyecare.com.gh",
  CLINIC_NAME: "Strong Eye Care",
  CLINIC_PHONE: "024 284 5206",
  CLINIC_ADDRESS:
    "Anloga Junction, Opposite Iron Birds Co Ltd, Kumasi, Ghana",
  SHEET_ID: "", // Leave blank when bound to the Sheet; otherwise paste the ID.
  SHEET_NAME: "Bookings",
  TIMEZONE: "Africa/Accra",
  DASHBOARD_URL: "", // Optional: your deployed /admin URL, e.g. https://your-site.web.app/admin
};

const HEADERS = [
  "Time Sent",
  "Preferred Date",
  "Preferred Time",
  "Full Name",
  "Phone",
  "Email",
  "Services",
  "Specific Need",
  "Status",
];

function doGet() {
  return jsonResponse({
    ok: true,
    service: "Strong Eye Care booking webhook",
  });
}

function doPost(e) {
  try {
    const data = parsePayload_(e);
    const services = Array.isArray(data.services)
      ? data.services.map(String).filter(Boolean)
      : [];

    if (!data.fullName || String(data.fullName).trim().length < 2) {
      throw new Error("Missing patient name.");
    }
    if (
      !data.email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))
    ) {
      throw new Error("Missing or invalid patient email.");
    }
    if (!services.length) {
      throw new Error("No services selected.");
    }

    appendBookingToSheet_(data, services);

    const warnings = [];
    try {
      sendPatientConfirmation_(data, services);
    } catch (error) {
      warnings.push("Patient email failed: " + error.message);
      console.error("Patient email failed", error);
    }
    try {
      sendClinicAlert_(data, services);
    } catch (error) {
      warnings.push("Clinic email failed: " + error.message);
      console.error("Clinic email failed", error);
    }

    return jsonResponse({ ok: true, warnings: warnings });
  } catch (error) {
    console.error("Booking webhook failed", error);
    return jsonResponse({ ok: false, error: error.message });
  }
}

function parsePayload_(e) {
  let raw = "";
  if (e && e.postData && e.postData.contents) {
    raw = e.postData.contents;
  } else if (e && e.parameter && e.parameter.payload) {
    raw = e.parameter.payload;
  }
  if (!raw) throw new Error("Empty request body.");
  return JSON.parse(raw);
}

function getSpreadsheet_() {
  if (CONFIG.SHEET_ID) return SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error(
      "No active spreadsheet. Bind this script to a Sheet or set CONFIG.SHEET_ID."
    );
  }
  return active;
}

function getSheet_() {
  const spreadsheet = getSpreadsheet_();
  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAME);
  }
  return sheet;
}

function ensureHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#005BC0");
    headerRange.setFontColor("#FFFFFF");
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }
}

function appendBookingToSheet_(data, services) {
  const sheet = getSheet_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureHeaders_(sheet);
    sheet.appendRow([
      data.submittedAtClient || new Date().toISOString(),
      safeSheetValue_(data.preferredDate),
      safeSheetValue_(data.preferredTime),
      safeSheetValue_(data.fullName),
      safeSheetValue_(data.phone),
      safeSheetValue_(data.email),
      safeSheetValue_(services.join("; ")),
      safeSheetValue_(data.specificNeed),
      "pending",
    ]);
  } finally {
    lock.releaseLock();
  }
}

function sendPatientConfirmation_(data, services) {
  const name = escapeHtml_(data.fullName);
  const date = escapeHtml_(formatPreferredDate_(data.preferredDate));
  const time = escapeHtml_(data.preferredTime || "");
  const servicesHtml = servicesListHtml_(services);
  const notes = data.specificNeed
    ? `<p style="margin:16px 0 0;color:#314863;font-size:14px;line-height:1.6;"><strong>Your notes:</strong><br>${escapeHtml_(
        data.specificNeed
      )}</p>`
    : "";

  const htmlBody = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#0F2942;">
      <div style="background:#005BC0;color:#FFFFFF;padding:22px 26px;border-radius:14px 14px 0 0;">
        <p style="margin:0 0 4px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;opacity:.85;">${escapeHtml_(
          CONFIG.CLINIC_NAME
        )}</p>
        <h1 style="margin:0;font-size:23px;line-height:1.3;">Appointment request received</h1>
      </div>
      <div style="border:1px solid #D1E4FF;border-top:0;border-radius:0 0 14px 14px;padding:26px;background:#FFFFFF;">
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello ${name},</p>
        <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">
          Thank you for requesting an appointment with ${escapeHtml_(
            CONFIG.CLINIC_NAME
          )}. Our team will contact you to confirm your slot.
        </p>
        <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.5;">
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;width:38%;">Preferred date</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;"><strong>${date}</strong></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;">Preferred time</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;"><strong>${time}</strong></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;vertical-align:top;">Service(s)</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;">${servicesHtml}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;color:#617996;">Clinic</td>
            <td style="padding:10px 0;">${escapeHtml_(
              CONFIG.CLINIC_ADDRESS
            )}<br><a href="tel:${escapeHtml_(
              CONFIG.CLINIC_PHONE.replace(/\s+/g, "")
            )}" style="color:#005BC0;">${escapeHtml_(
              CONFIG.CLINIC_PHONE
            )}</a></td>
          </tr>
        </table>
        ${notes}
        <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#314863;">
          This is an appointment request, not a confirmed booking. If you need to
          reach us sooner, call
          <a href="tel:${escapeHtml_(
            CONFIG.CLINIC_PHONE.replace(/\s+/g, "")
          )}" style="color:#005BC0;">${escapeHtml_(CONFIG.CLINIC_PHONE)}</a>.
        </p>
      </div>
    </div>
  `;

  const plainBody = [
    `Hello ${data.fullName},`,
    "",
    `Thank you for requesting an appointment with ${CONFIG.CLINIC_NAME}.`,
    `Preferred date: ${formatPreferredDate_(data.preferredDate)}`,
    `Preferred time: ${data.preferredTime || ""}`,
    `Services: ${services.join(", ")}`,
    data.specificNeed ? `Notes: ${data.specificNeed}` : "",
    "",
    `${CONFIG.CLINIC_ADDRESS}`,
    `Phone: ${CONFIG.CLINIC_PHONE}`,
    "",
    "This is an appointment request, not a confirmed booking. Our team will contact you to confirm.",
  ]
    .filter(Boolean)
    .join("\n");

  MailApp.sendEmail({
    to: data.email,
    subject: `Appointment request received — ${CONFIG.CLINIC_NAME}`,
    body: plainBody,
    htmlBody: htmlBody,
    name: CONFIG.CLINIC_NAME,
    replyTo: CONFIG.CLINIC_EMAIL,
  });
}

function sendClinicAlert_(data, services) {
  const servicesHtml = servicesListHtml_(services);
  const notes = data.specificNeed
    ? `<p style="margin:16px 0 0;color:#314863;font-size:14px;line-height:1.6;"><strong>Specific need:</strong><br>${escapeHtml_(
        data.specificNeed
      )}</p>`
    : "";

  const htmlBody = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#0F2942;">
      <div style="background:#0F2942;color:#FFFFFF;padding:22px 26px;border-radius:14px 14px 0 0;">
        <p style="margin:0 0 4px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;opacity:.85;">New website booking</p>
        <h1 style="margin:0;font-size:23px;line-height:1.3;">${escapeHtml_(
          data.fullName
        )}</h1>
      </div>
      <div style="border:1px solid #D1E4FF;border-top:0;border-radius:0 0 14px 14px;padding:26px;background:#FFFFFF;">
        <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.5;">
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;width:38%;">Preferred date</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;"><strong>${escapeHtml_(
              formatPreferredDate_(data.preferredDate)
            )}</strong></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;">Preferred time</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;"><strong>${escapeHtml_(
              data.preferredTime || ""
            )}</strong></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;">Phone</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;"><a href="tel:${escapeHtml_(
              String(data.phone || "").replace(/\s+/g, "")
            )}" style="color:#005BC0;">${escapeHtml_(
              data.phone || ""
            )}</a></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;">Email</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;"><a href="mailto:${escapeHtml_(
              data.email
            )}" style="color:#005BC0;">${escapeHtml_(
              data.email
            )}</a></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;color:#617996;vertical-align:top;">Service(s)</td>
            <td style="padding:10px 0;border-bottom:1px solid #E9F1FF;">${servicesHtml}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;color:#617996;">Submitted</td>
            <td style="padding:10px 0;">${escapeHtml_(
              data.submittedAtClient || new Date().toISOString()
            )}</td>
          </tr>
        </table>
        ${notes}
        <p style="margin:22px 0 0;">
          <a href="mailto:${escapeHtml_(
            data.email
          )}" style="display:inline-block;background:#005BC0;color:#FFFFFF;text-decoration:none;padding:11px 18px;border-radius:8px;font-size:14px;font-weight:bold;">Reply to patient</a>
        </p>
      </div>
    </div>
  `;

  const plainBody = [
    "NEW WEBSITE BOOKING",
    "",
    `Patient: ${data.fullName}`,
    `Preferred: ${formatPreferredDate_(data.preferredDate)} at ${
      data.preferredTime || ""
    }`,
    `Phone: ${data.phone || ""}`,
    `Email: ${data.email || ""}`,
    `Services: ${services.join(", ")}`,
    data.specificNeed ? `Specific need: ${data.specificNeed}` : "",
    `Submitted: ${data.submittedAtClient || new Date().toISOString()}`,
    CONFIG.DASHBOARD_URL ? `Open the dashboard: ${CONFIG.DASHBOARD_URL}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  MailApp.sendEmail({
    to: CONFIG.CLINIC_EMAIL,
    subject: `New booking — ${singleLine_(data.fullName)} — ${singleLine_(
      formatPreferredDate_(data.preferredDate)
    )} ${singleLine_(data.preferredTime || "")}`,
    body: plainBody,
    htmlBody: htmlBody,
    name: CONFIG.CLINIC_NAME,
    replyTo: data.email,
  });
}

function servicesListHtml_(services) {
  return services
    .map(
      (service) =>
        `<span style="display:inline-block;background:#E9F1FF;color:#001A41;border-radius:999px;padding:3px 9px;margin:0 4px 4px 0;font-size:12px;">${escapeHtml_(
          service
        )}</span>`
    )
    .join("");
}

function formatPreferredDate_(value) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return String(value);
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
  );
  if (isNaN(date.getTime())) return String(value);
  return Utilities.formatDate(
    date,
    CONFIG.TIMEZONE,
    "EEEE, d MMMM yyyy"
  );
}

function escapeHtml_(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeSheetValue_(value) {
  const text = String(value === null || value === undefined ? "" : value);
  // Stop spreadsheet formula injection from public form fields.
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function singleLine_(value) {
  return String(value === null || value === undefined ? "" : value).replace(
    /[\r\n]+/g,
    " "
  );
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
