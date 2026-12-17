import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {
  auth,
  db,
  firebaseReady,
  usingEmulators,
} from "./firebase.js";
import {
  STATUSES,
  addDays,
  clinicTodayInputValue,
  clinicTodayUtc,
  formatDateTime,
  formatPreferredDate,
  normalizeStatus,
  parseDateInput,
  startOfMonth,
  startOfNextMonth,
  startOfWeekMonday,
  statusLabel,
  toTelHref,
} from "./shared.js";

const loginView = document.getElementById("admin-login-view");
const dashboardView = document.getElementById("admin-dashboard-view");
const loginForm = document.getElementById("admin-login-form");
const emailInput = document.getElementById("admin-email");
const passwordInput = document.getElementById("admin-password");
const loginError = document.getElementById("login-error");
const loginSubmitBtn = document.getElementById("login-submit-btn");
const loginSubmitIcon = document.getElementById("login-submit-icon");
const loginSubmitSpinner = document.getElementById("login-submit-spinner");
const loginSubmitLabel = document.getElementById("login-submit-label");
const signOutBtn = document.getElementById("sign-out-btn");
const configNotice = document.getElementById("admin-config-notice");
const setupNotice = document.getElementById("admin-setup-notice");
const adminUid = document.getElementById("admin-uid");

const tbody = document.getElementById("bookings-tbody");
const filterTabs = [...document.querySelectorAll(".filter-tab")];
const visibleRowsLabel = document.getElementById("visible-rows-label");
const kpiTotal = document.getElementById("kpi-total");
const kpiPending = document.getElementById("kpi-pending");
const kpiConfirmed = document.getElementById("kpi-confirmed");
const kpiToday = document.getElementById("kpi-today");

const csvBtn = document.getElementById("export-csv-btn");
const csvToast = document.getElementById("csv-toast");
const csvToastText = document.getElementById("csv-toast-text");
const csvToastClose = document.getElementById("csv-toast-close");

const CSV_HEADERS = [
  "Time Sent",
  "Preferred Date",
  "Preferred Time",
  "Patient Name",
  "Phone",
  "Email",
  "Services",
  "Specific Need",
  "Status",
];

const STATUS_CLASSES = {
  pending: "bg-warning-container text-on-warning-container border-warning/40",
  confirmed:
    "bg-success-container text-on-success-container border-trust-teal/40",
  completed:
    "bg-light-surface-container text-light-on-primary-container border-light-outline-variant",
  cancelled:
    "bg-light-error-container text-light-on-error-container border-light-error/40",
};

let bookings = [];
let currentFilter = "All";
let currentUser = null;
let unsubscribeBookings = null;
let loading = false;
let toastTimer = null;

function setLoginError(message) {
  loginError.textContent = message || "";
  loginError.hidden = !message;
}

function setLoginLoading(value) {
  loginSubmitBtn.disabled = value;
  loginSubmitBtn.setAttribute("aria-busy", value ? "true" : "false");
  loginSubmitIcon.hidden = value;
  loginSubmitSpinner.hidden = !value;
  loginSubmitLabel.textContent = value
    ? "Signing In…"
    : "Sign In to Dashboard";
}

function showLoginView() {
  loginView.hidden = false;
  dashboardView.hidden = true;
  signOutBtn.hidden = true;
  setLoginLoading(false);
  passwordInput.value = "";
  setupNotice.hidden = true;
}

function showDashboardView() {
  loginView.hidden = true;
  dashboardView.hidden = false;
  signOutBtn.hidden = false;
  setLoginError("");
  setLoginLoading(false);
}

function stopBookingsListener() {
  if (unsubscribeBookings) {
    unsubscribeBookings();
    unsubscribeBookings = null;
  }
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value.toDate === "function") {
    const date = value.toDate();
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value.seconds === "number") {
    return new Date(value.seconds * 1000);
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function mapBooking(snapshot) {
  const data = snapshot.data() || {};
  const submittedAt =
    toDate(data.submittedAt) || toDate(data.submittedAtClient);
  return {
    id: snapshot.id,
    fullName: String(data.fullName || data.name || "Unknown patient"),
    email: String(data.email || ""),
    phone: String(data.phone || ""),
    services: Array.isArray(data.services)
      ? data.services.map((service) => String(service)).filter(Boolean)
      : [],
    preferredDate: String(data.preferredDate || ""),
    preferredTime: String(data.preferredTime || ""),
    specificNeed: String(data.specificNeed || data.need || ""),
    status: normalizeStatus(data.status),
    submittedAt,
    submittedAtClient: String(data.submittedAtClient || ""),
    sortTime: submittedAt ? submittedAt.getTime() : 0,
  };
}

function updateKPIs() {
  const today = clinicTodayInputValue();
  kpiTotal.textContent = String(bookings.length);
  kpiPending.textContent = String(
    bookings.filter((booking) => booking.status === "pending").length
  );
  kpiConfirmed.textContent = String(
    bookings.filter((booking) => booking.status === "confirmed").length
  );
  kpiToday.textContent = String(
    bookings.filter((booking) => booking.preferredDate === today).length
  );
}

function getFilteredBookings() {
  if (currentFilter === "All") return bookings;

  const today = clinicTodayUtc();
  const value = clinicTodayInputValue();
  if (!today) return bookings;

  if (currentFilter === "Today") {
    return bookings.filter((booking) => booking.preferredDate === value);
  }

  if (currentFilter === "This Week") {
    const weekStart = startOfWeekMonday(today);
    const weekEnd = addDays(weekStart, 7);
    return bookings.filter((booking) => {
      const date = parseDateInput(booking.preferredDate);
      return date && date >= weekStart && date < weekEnd;
    });
  }

  if (currentFilter === "This Month") {
    const monthStart = startOfMonth(today);
    const monthEnd = startOfNextMonth(today);
    return bookings.filter((booking) => {
      const date = parseDateInput(booking.preferredDate);
      return date && date >= monthStart && date < monthEnd;
    });
  }

  return bookings;
}

function makeCell(className) {
  const cell = document.createElement("td");
  cell.className = className;
  return cell;
}

function makeText(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function renderMessage(message) {
  tbody.innerHTML = "";
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 8;
  cell.className =
    "px-4 py-10 text-center font-body text-body-sm text-light-on-surface-variant";
  cell.textContent = message;
  row.appendChild(cell);
  tbody.appendChild(row);
}

function statusSelectClasses(status) {
  return (
    "min-h-[36px] rounded-md border px-2.5 py-1 font-label text-label-sm capitalize focus:outline-none focus:ring-2 focus:ring-medical-blue " +
    (STATUS_CLASSES[status] || STATUS_CLASSES.completed)
  );
}

function buildStatusSelect(booking) {
  const select = document.createElement("select");
  select.setAttribute(
    "aria-label",
    `Update status for ${booking.fullName}`
  );
  select.className = statusSelectClasses(booking.status);
  select.dataset.bookingId = booking.id;

  STATUSES.forEach((status) => {
    const option = document.createElement("option");
    option.value = status;
    option.textContent = statusLabel(status);
    option.selected = status === booking.status;
    select.appendChild(option);
  });

  select.addEventListener("change", () => {
    updateStatus(booking, select);
  });
  return select;
}

function renderTable() {
  tbody.innerHTML = "";

  if (loading) {
    visibleRowsLabel.textContent = "Loading…";
    renderMessage("Loading appointment requests…");
    return;
  }

  const rows = getFilteredBookings();
  visibleRowsLabel.textContent =
    `Showing ${rows.length} request${rows.length === 1 ? "" : "s"}`;

  if (rows.length === 0) {
    renderMessage(
      bookings.length === 0
        ? "No appointment requests yet. New bookings will appear here automatically."
        : "No appointment requests match this filter."
    );
    return;
  }

  rows.forEach((booking) => {
    const row = document.createElement("tr");
    row.className = "hover:bg-light-surface-subtle/60 align-top";

    const submittedCell = makeCell(
      "px-4 py-3.5 font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap"
    );
    submittedCell.textContent = formatDateTime(booking.submittedAt);
    row.appendChild(submittedCell);

    const nameCell = makeCell(
      "px-4 py-3.5 font-label text-label-md text-deep-navy whitespace-nowrap"
    );
    nameCell.textContent = booking.fullName;
    row.appendChild(nameCell);

    const phoneCell = makeCell(
      "px-4 py-3.5 font-mono text-mono-sm text-deep-navy tabular-nums whitespace-nowrap"
    );
    if (booking.phone) {
      const phoneLink = document.createElement("a");
      phoneLink.href = `tel:${toTelHref(booking.phone)}`;
      phoneLink.className = "hover:text-light-primary underline-offset-2 hover:underline";
      phoneLink.textContent = booking.phone;
      phoneCell.appendChild(phoneLink);
    } else {
      phoneCell.textContent = "—";
    }
    row.appendChild(phoneCell);

    const emailCell = makeCell(
      "px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap"
    );
    if (booking.email) {
      const emailLink = document.createElement("a");
      emailLink.href = `mailto:${booking.email}`;
      emailLink.className = "hover:text-light-primary underline-offset-2 hover:underline";
      emailLink.textContent = booking.email;
      emailCell.appendChild(emailLink);
    } else {
      emailCell.textContent = "—";
    }
    row.appendChild(emailCell);

    const servicesCell = makeCell("px-4 py-3.5 max-w-[260px]");
    if (booking.services.length) {
      booking.services.forEach((service) => {
        servicesCell.appendChild(
          makeText(
            "span",
            "inline-block px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-primary-container font-label text-label-sm mr-1 mb-1",
            service
          )
        );
      });
    } else {
      servicesCell.textContent = "—";
    }
    row.appendChild(servicesCell);

    const preferredCell = makeCell(
      "px-4 py-3.5 font-mono text-mono-sm text-deep-navy tabular-nums whitespace-nowrap"
    );
    preferredCell.appendChild(
      makeText(
        "span",
        "block",
        formatPreferredDate(booking.preferredDate)
      )
    );
    preferredCell.appendChild(
      makeText("span", "block text-light-on-surface-variant", booking.preferredTime || "—")
    );
    row.appendChild(preferredCell);

    const needCell = makeCell(
      "px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant max-w-[240px]"
    );
    needCell.textContent = booking.specificNeed || "—";
    row.appendChild(needCell);

    const statusCell = makeCell("px-4 py-3.5 whitespace-nowrap");
    statusCell.appendChild(buildStatusSelect(booking));
    row.appendChild(statusCell);

    tbody.appendChild(row);
  });
}

function renderAll() {
  updateKPIs();
  renderTable();
}

async function updateStatus(booking, select) {
  const nextStatus = String(select.value).toLowerCase();
  const previousStatus = booking.status;
  if (!STATUSES.includes(nextStatus) || nextStatus === previousStatus) {
    select.value = previousStatus;
    return;
  }

  select.disabled = true;
  select.classList.add("opacity-60");
  try {
    await updateDoc(doc(db, "bookings", booking.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
      updatedBy: currentUser ? currentUser.email || currentUser.uid : null,
    });
    booking.status = nextStatus;
    select.className = statusSelectClasses(nextStatus);
    updateKPIs();
    showToast(
      `Status for ${booking.fullName} updated to ${statusLabel(nextStatus)}.`
    );
  } catch (error) {
    console.error("Status update failed:", error);
    select.value = previousStatus;
    if (error && error.code === "permission-denied") {
      showAdminSetup();
    }
    showToast(
      "Could not update the appointment status. Please try again.",
      "error"
    );
  } finally {
    select.disabled = false;
    select.classList.remove("opacity-60");
  }
}

function showAdminSetup() {
  setupNotice.hidden = false;
  adminUid.textContent = currentUser ? currentUser.uid : "your UID";
}

function subscribeToBookings() {
  stopBookingsListener();
  if (!db || !currentUser) return;

  loading = true;
  setupNotice.hidden = true;
  renderTable();

  const bookingsQuery = query(
    collection(db, "bookings"),
    orderBy("submittedAt", "desc")
  );

  unsubscribeBookings = onSnapshot(
    bookingsQuery,
    (snapshot) => {
      bookings = snapshot.docs
        .map(mapBooking)
        .sort((a, b) => b.sortTime - a.sortTime);
      loading = false;
      setupNotice.hidden = true;
      renderAll();
    },
    (error) => {
      console.error("Could not load bookings:", error);
      loading = false;
      bookings = [];
      updateKPIs();
      if (error && error.code === "permission-denied") {
        showAdminSetup();
        renderMessage(
          "This account is signed in but is not authorised as a clinic admin."
        );
        visibleRowsLabel.textContent = "Showing 0 requests";
      } else {
        renderMessage(
          "We could not load appointment requests. Please refresh or try again."
        );
        visibleRowsLabel.textContent = "Showing 0 requests";
        showToast(
          "Could not load appointments. Check your connection and try again.",
          "error"
        );
      }
    }
  );
}

function setLoginLoadingMessage(message) {
  loginSubmitLabel.textContent = message;
}

function authErrorMessage(code) {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "The email address or password is incorrect.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact your Firebase administrator.";
    case "auth/too-many-requests":
      return "Too many sign-in attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Could not reach Firebase. Check your internet connection and try again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Authentication.";
    case "auth/unauthorized-domain":
      return "This domain is not authorised in Firebase Authentication.";
    default:
      return "Sign-in failed. Please check your details and try again.";
  }
}

function showToast(message, tone = "success") {
  csvToast.hidden = false;
  csvToastText.textContent = message;
  csvToast.classList.remove(
    "bg-success-container",
    "text-on-success-container",
    "bg-warning-container",
    "text-on-warning-container",
    "bg-light-error-container",
    "text-light-on-error-container"
  );

  if (tone === "error") {
    csvToast.classList.add(
      "bg-light-error-container",
      "text-light-on-error-container"
    );
  } else if (tone === "warning") {
    csvToast.classList.add(
      "bg-warning-container",
      "text-on-warning-container"
    );
  } else {
    csvToast.classList.add(
      "bg-success-container",
      "text-on-success-container"
    );
  }

  const icon = csvToast.querySelector(".material-symbols-outlined");
  if (icon) {
    icon.textContent =
      tone === "error" ? "error" : tone === "warning" ? "warning" : "check_circle";
  }

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    csvToast.hidden = true;
  }, 6000);
}

function csvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);
  // Prevent spreadsheet formula injection from patient-supplied text.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function exportCsv() {
  const rows = getFilteredBookings();
  if (rows.length === 0) {
    showToast("There are no appointments in this view to export.", "warning");
    return;
  }

  const lines = [CSV_HEADERS.map(csvCell).join(",")];
  rows.forEach((booking) => {
    lines.push(
      [
        booking.submittedAtClient ||
          (booking.submittedAt ? booking.submittedAt.toISOString() : ""),
        booking.preferredDate,
        booking.preferredTime,
        booking.fullName,
        booking.phone,
        booking.email,
        booking.services.join("; "),
        booking.specificNeed,
        statusLabel(booking.status),
      ]
        .map(csvCell)
        .join(",")
    );
  });

  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `strong-eye-care-bookings-${clinicTodayInputValue()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  showToast(
    `Excel (CSV) export ready for ${rows.length} appointment record${
      rows.length === 1 ? "" : "s"
    } (${currentFilter}).`
  );
}

filterTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    currentFilter = tab.getAttribute("data-filter") || "All";
    filterTabs.forEach((candidate) => {
      const active = candidate === tab;
      candidate.setAttribute("aria-selected", active ? "true" : "false");
      if (active) {
        candidate.classList.add(
          "bg-light-primary",
          "text-light-on-primary"
        );
        candidate.classList.remove(
          "text-light-on-surface-variant",
          "hover:bg-light-surface-subtle"
        );
      } else {
        candidate.classList.remove(
          "bg-light-primary",
          "text-light-on-primary"
        );
        candidate.classList.add(
          "text-light-on-surface-variant",
          "hover:bg-light-surface-subtle"
        );
      }
    });
    renderTable();
  });
});

csvBtn.addEventListener("click", exportCsv);
csvToastClose.addEventListener("click", () => {
  csvToast.hidden = true;
  window.clearTimeout(toastTimer);
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setLoginError("");

  if (!firebaseReady || !auth) {
    configNotice.hidden = false;
    setLoginError(
      "Firebase is not configured yet. Add your web app keys to public/config.js."
    );
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    setLoginError("Enter your email address and password.");
    return;
  }

  setLoginLoading(true);
  setLoginLoadingMessage("Signing In…");
  try {
    await signInWithEmailAndPassword(auth, email, password);
    passwordInput.value = "";
  } catch (error) {
    console.error("Sign-in failed:", error);
    setLoginError(authErrorMessage(error && error.code));
    passwordInput.focus();
  } finally {
    setLoginLoading(false);
  }
});

signOutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign-out failed:", error);
    showToast("Could not sign out. Please try again.", "error");
  }
});

if (firebaseReady && auth) {
  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    if (user) {
      showDashboardView();
      subscribeToBookings();
    } else {
      stopBookingsListener();
      bookings = [];
      loading = false;
      showLoginView();
      renderAll();
    }
  });
} else {
  configNotice.hidden = false;
  if (usingEmulators) {
    console.warn("Firebase emulator mode requested, but Firebase is not ready.");
  }
  showLoginView();
  renderAll();
}
