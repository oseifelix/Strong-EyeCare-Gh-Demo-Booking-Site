/**
 * Shared constants and date/time helpers.
 *
 * Appointment dates are date-only values (`YYYY-MM-DD`). They are parsed as
 * UTC midnights so that "today", week boundaries, and date formatting do not
 * shift when the admin is travelling or their device timezone changes.
 */

export const CLINIC_TIME_ZONE = "Africa/Accra";

export const SERVICES = Object.freeze([
  "Comprehensive Eye Examination",
  "Refraction & Vision Testing",
  "Treatment of Various Eye Conditions",
  "Dispensing of Lenses & Frames",
  "Contact Lenses",
  "Corporate Eye Care",
  "Diagnosis of Ocular & Systemic Conditions",
  "Child Eye Care",
  "DVLA Eye Test",
]);

export const STATUSES = Object.freeze([
  "pending",
  "confirmed",
  "completed",
  "cancelled",
]);

export const STATUS_LABELS = Object.freeze({
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
});

/** Parse a YYYY-MM-DD input into a UTC-midnight Date, or null if invalid. */
export function parseDateInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Today's date in the clinic timezone as YYYY-MM-DD. */
export function clinicTodayInputValue() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

/** Today in the clinic timezone as a UTC-midnight Date. */
export function clinicTodayUtc() {
  return parseDateInput(clinicTodayInputValue());
}

/** Monday 00:00 UTC of the week containing the supplied UTC date. */
export function startOfWeekMonday(date) {
  const result = new Date(date.getTime());
  const offset = (result.getUTCDay() + 6) % 7;
  result.setUTCDate(result.getUTCDate() - offset);
  return result;
}

export function startOfMonth(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function startOfNextMonth(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
}

/** ISO date string for a UTC-midnight Date. */
export function dateInputValue(date) {
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function addDays(date, days) {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

/** Parse "8:30 AM" / "17:00" into minutes after midnight. */
export function timeToMinutes(value) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(value || "").trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 23) return null;
  const meridiem = (match[3] || "").toUpperCase();
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === "PM" && hours !== 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
  }
  return hours * 60 + minutes;
}

/**
 * Clinic opening window for a date. Returns null on Sundays.
 * Weekdays 08:00–18:00; Saturdays 10:00–16:00.
 */
export function clinicWindowFor(date) {
  if (!date) return null;
  const day = date.getUTCDay();
  if (day === 0) return null;
  if (day === 6) {
    return {
      open: 10 * 60,
      close: 16 * 60,
      label: "Saturday clinic hours: 10:00 AM – 4:00 PM",
    };
  }
  return {
    open: 8 * 60,
    close: 18 * 60,
    label: "Weekday clinic hours: 8:00 AM – 6:00 PM",
  };
}

export function isWithinClinicHours(date, time) {
  const window = clinicWindowFor(date);
  const minutes = timeToMinutes(time);
  if (!window || minutes === null) return false;
  return minutes >= window.open && minutes <= window.close;
}

/** Format a submitted-at Date (or ISO string) in the clinic timezone. */
export function formatDateTime(value) {
  const date =
    value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** Friendly date for a YYYY-MM-DD appointment date. */
export function formatPreferredDate(value) {
  const date = parseDateInput(value);
  if (!date) return value || "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Convert a Ghana phone number into a usable tel: target. */
export function toTelHref(phone) {
  const cleaned = String(phone || "").replace(/[^\d+]/g, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("+")) return cleaned;
  if (cleaned.startsWith("0")) return `+233${cleaned.slice(1)}`;
  return cleaned;
}

export function normalizeStatus(value) {
  const status = String(value || "pending").trim().toLowerCase();
  return STATUSES.includes(status) ? status : "pending";
}

export function statusLabel(value) {
  return STATUS_LABELS[normalizeStatus(value)];
}
