import {
  addDoc,
  collection,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { db, firebaseReady, usingEmulators } from "./firebase.js";
import { APPS_SCRIPT_WEBHOOK_URL, CLINIC } from "../config.js";
import {
  SERVICES,
  clinicTodayInputValue,
  clinicWindowFor,
  formatPreferredDate,
  isWithinClinicHours,
  isValidEmail,
  parseDateInput,
  timeToMinutes,
} from "./shared.js";

const form = document.getElementById("booking-form");
const nameInput = document.getElementById("patient-name");
const emailInput = document.getElementById("patient-email");
const phoneInput = document.getElementById("patient-phone");
const dateInput = document.getElementById("visit-date");
const timeSelect = document.getElementById("visit-time");
const notesInput = document.getElementById("patient-notes");
const dateHint = document.getElementById("date-hours-hint");
const errorBox = document.getElementById("booking-error");
const confirmation = document.getElementById("booking-confirmation");
const confirmationSummary = document.getElementById("confirmation-summary");
const configNotice = document.getElementById("booking-config-notice");
const submitButton = document.getElementById("booking-submit-btn");
const submitIcon = document.getElementById("booking-submit-icon");
const submitSpinner = document.getElementById("booking-submit-spinner");
const submitLabel = document.getElementById("booking-submit-label");
const countLabel = document.getElementById("selected-count-label");
const serviceCards = [...document.querySelectorAll(".service-card")];
const servicePills = [...document.querySelectorAll(".service-pill")];

const weekdaySlots = [
  "8:30 AM",
  "9:30 AM",
  "10:30 AM",
  "11:30 AM",
  "1:00 PM",
  "2:30 PM",
  "4:00 PM",
  "5:00 PM",
];
const saturdaySlots = [
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "1:30 PM",
  "2:30 PM",
  "3:30 PM",
];
const defaultHint =
  "Mon–Fri: 8:00 AM–6:00 PM · Sat: 10:00 AM–4:00 PM";

const selectedServices = new Set();
let submitting = false;

function setHint(message, isError) {
  dateHint.textContent = message;
  dateHint.classList.toggle("text-light-error", Boolean(isError));
  dateHint.classList.toggle(
    "text-light-on-surface-variant",
    !isError
  );
}

function populateSlots(slots, disabledMessage) {
  timeSelect.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = disabledMessage || "Select a time slot";
  timeSelect.appendChild(placeholder);
  timeSelect.disabled = Boolean(disabledMessage);

  if (!disabledMessage) {
    slots.forEach((slot) => {
      const option = document.createElement("option");
      option.value = slot;
      option.textContent = slot;
      timeSelect.appendChild(option);
    });
  }
}

function syncServiceUI() {
  serviceCards.forEach((card) => {
    const name = card.getAttribute("data-service");
    const active = selectedServices.has(name);
    card.setAttribute("aria-pressed", active ? "true" : "false");

    const checkIcon = card.querySelector(".service-check-icon");
    const iconBox = card.querySelector(".service-icon-box");

    if (active) {
      card.classList.remove(
        "bg-light-surface",
        "border",
        "border-light-outline-variant"
      );
      card.classList.add(
        "bg-light-surface-container",
        "border-2",
        "border-medical-blue",
        "shadow-sm"
      );
      if (checkIcon) {
        checkIcon.textContent = "check_circle";
        checkIcon.classList.remove("text-light-outline");
        checkIcon.classList.add("text-light-primary");
        checkIcon.style.fontVariationSettings = "'FILL' 1";
      }
      if (iconBox) {
        iconBox.classList.remove(
          "bg-light-primary-container",
          "text-light-on-primary-container"
        );
        iconBox.classList.add(
          "bg-light-primary",
          "text-light-on-primary"
        );
      }
    } else {
      card.classList.add(
        "bg-light-surface",
        "border",
        "border-light-outline-variant"
      );
      card.classList.remove(
        "bg-light-surface-container",
        "border-2",
        "border-medical-blue",
        "shadow-sm"
      );
      if (checkIcon) {
        checkIcon.textContent = "add_circle_outline";
        checkIcon.classList.add("text-light-outline");
        checkIcon.classList.remove("text-light-primary");
        checkIcon.style.fontVariationSettings = "'FILL' 0";
      }
      if (iconBox) {
        iconBox.classList.add(
          "bg-light-primary-container",
          "text-light-on-primary-container"
        );
        iconBox.classList.remove(
          "bg-light-primary",
          "text-light-on-primary"
        );
      }
    }
  });

  servicePills.forEach((pill) => {
    const name = pill.getAttribute("data-pill-service");
    const active = selectedServices.has(name);
    pill.setAttribute("aria-pressed", active ? "true" : "false");

    if (active) {
      pill.classList.remove(
        "bg-light-surface-subtle",
        "text-deep-navy",
        "border-light-outline-variant"
      );
      pill.classList.add(
        "bg-light-primary",
        "text-light-on-primary",
        "border-light-primary"
      );
    } else {
      pill.classList.add(
        "bg-light-surface-subtle",
        "text-deep-navy",
        "border-light-outline-variant"
      );
      pill.classList.remove(
        "bg-light-primary",
        "text-light-on-primary",
        "border-light-primary"
      );
    }
  });

  countLabel.textContent = `${selectedServices.size} selected`;
}

function toggleService(name) {
  if (!name) return;
  if (selectedServices.has(name)) {
    selectedServices.delete(name);
  } else {
    selectedServices.add(name);
  }
  syncServiceUI();
}

serviceCards.forEach((card) => {
  card.addEventListener("click", () => {
    toggleService(card.getAttribute("data-service"));
  });
});

servicePills.forEach((pill) => {
  pill.addEventListener("click", () => {
    toggleService(pill.getAttribute("data-pill-service"));
  });
});

function handleDateChange() {
  errorBox.hidden = true;
  const value = dateInput.value;

  if (!value) {
    populateSlots(weekdaySlots);
    setHint(defaultHint, false);
    return;
  }

  const date = parseDateInput(value);
  if (!date) {
    populateSlots([], "Choose a valid date first");
    setHint("Please choose a valid appointment date.", true);
    return;
  }

  if (value < clinicTodayInputValue()) {
    populateSlots([], "Please choose a future date");
    setHint("Please choose today or a future date.", true);
    return;
  }

  const window = clinicWindowFor(date);
  if (!window) {
    populateSlots([], "Clinic closed on Sundays");
    setHint(
      "We are closed on Sundays. Please select Monday–Saturday.",
      true
    );
    return;
  }

  populateSlots(date.getUTCDay() === 6 ? saturdaySlots : weekdaySlots);
  setHint(window.label, false);
}

dateInput.min = clinicTodayInputValue();
populateSlots(weekdaySlots);
setHint(defaultHint, false);
dateInput.addEventListener("change", handleDateChange);

function showError(message, focusTarget) {
  errorBox.textContent = message;
  errorBox.hidden = false;
  if (focusTarget) focusTarget.focus();
}

form.addEventListener("input", () => {
  errorBox.hidden = true;
});

form.addEventListener("change", () => {
  errorBox.hidden = true;
});

function setSubmitting(value) {
  submitting = value;
  submitButton.disabled = value;
  submitButton.setAttribute("aria-busy", value ? "true" : "false");
  submitIcon.hidden = value;
  submitSpinner.hidden = !value;
  submitLabel.textContent = value
    ? "Sending Request…"
    : "Confirm Appointment Request";
}

function notifyAppsScript(payload) {
  const url = String(APPS_SCRIPT_WEBHOOK_URL || "").trim();
  if (!url || /PASTE_|YOUR_/i.test(url)) return;

  fetch(url, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch((error) => {
    // Firestore already has the booking, so the confirmation still stands.
    console.warn("Apps Script webhook could not be reached:", error);
  });
}

function validate() {
  const fullName = nameInput.value.trim().replace(/\s+/g, " ");
  const email = emailInput.value.trim();
  const phone = phoneInput.value.trim();
  const preferredDate = dateInput.value;
  const preferredTime = timeSelect.value;
  const specificNeed = notesInput.value.trim();

  if (!fullName) {
    return { error: "Please enter your full name.", focus: nameInput };
  }
  if (fullName.length < 2) {
    return { error: "Please enter a valid full name.", focus: nameInput };
  }
  if (!isValidEmail(email)) {
    return {
      error: "Please enter a valid email address, e.g. you@example.com.",
      focus: emailInput,
    };
  }
  const phoneDigits = phone.replace(/\D/g, "");
  if (phoneDigits.length < 7) {
    return {
      error: "Please enter a valid phone number so we can confirm your slot.",
      focus: phoneInput,
    };
  }
  if (selectedServices.size === 0) {
    return {
      error: "Please select at least one eye care service.",
      focus: document.getElementById("service-pills"),
    };
  }
  if (![...selectedServices].every((service) => SERVICES.includes(service))) {
    return {
      error: "One of the selected services is not available. Please choose again.",
      focus: document.getElementById("service-pills"),
    };
  }
  if (!preferredDate) {
    return {
      error: "Please choose your preferred visit date.",
      focus: dateInput,
    };
  }
  const date = parseDateInput(preferredDate);
  if (!date) {
    return {
      error: "Please choose a valid visit date.",
      focus: dateInput,
    };
  }
  if (preferredDate < clinicTodayInputValue()) {
    return {
      error: "Please choose today or a future appointment date.",
      focus: dateInput,
    };
  }
  if (date.getUTCDay() === 0) {
    return {
      error:
        "We are closed on Sundays. Please choose a Monday–Saturday appointment.",
      focus: dateInput,
    };
  }
  if (!preferredTime) {
    return {
      error: "Please select a preferred time slot.",
      focus: timeSelect,
    };
  }
  const window = clinicWindowFor(date);
  if (!isWithinClinicHours(date, preferredTime)) {
    const label = window ? window.label.toLowerCase() : "clinic hours";
    return {
      error: `That time is outside our ${label}. Please choose an available slot.`,
      focus: timeSelect,
    };
  }
  if (specificNeed.length > 1000) {
    return {
      error: "Please keep your notes under 1,000 characters.",
      focus: notesInput,
    };
  }
  if (timeToMinutes(preferredTime) === null) {
    return {
      error: "Please choose a valid time slot.",
      focus: timeSelect,
    };
  }

  return {
    data: {
      fullName,
      email,
      phone,
      services: [...selectedServices],
      preferredDate,
      preferredTime,
      specificNeed,
    },
  };
}

function showConfirmation(booking) {
  confirmationSummary.textContent =
    `Thank you, ${booking.fullName}. Your request for ` +
    `${booking.services.join(", ")} on ` +
    `${formatPreferredDate(booking.preferredDate)} at ${booking.preferredTime} ` +
    `has been received. Our team will contact you on ${booking.phone} or ` +
    `${booking.email} to confirm. If you need us sooner, call ${CLINIC.phoneDisplay}.`;
  confirmation.hidden = false;
  confirmation.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetForm() {
  form.reset();
  selectedServices.clear();
  syncServiceUI();
  dateInput.min = clinicTodayInputValue();
  populateSlots(weekdaySlots);
  setHint(defaultHint, false);
  errorBox.hidden = true;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting) return;

  const result = validate();
  if (result.error) {
    showError(result.error, result.focus);
    return;
  }

  if (!firebaseReady || !db) {
    configNotice.hidden = false;
    showError(
      "Online booking is not connected yet. Please call 024 284 5206 to book your appointment."
    );
    return;
  }

  const booking = result.data;
  const submittedAtClient = new Date().toISOString();
  setSubmitting(true);
  errorBox.hidden = true;

  try {
    await addDoc(collection(db, "bookings"), {
      ...booking,
      status: "pending",
      submittedAt: serverTimestamp(),
      submittedAtClient,
    });

    notifyAppsScript({
      ...booking,
      submittedAtClient,
    });

    showConfirmation(booking);
    resetForm();
  } catch (error) {
    console.error("Booking submission failed:", error);
    const code = error && error.code ? error.code : "";
    let message =
      "We could not save your request. Please try again or call 024 284 5206.";
    if (code === "permission-denied") {
      message =
        "We could not save your request right now. Please call 024 284 5206 so we can book you in.";
    } else if (code === "unavailable") {
      message =
        "We could not reach the booking service. Check your internet connection and try again, or call 024 284 5206.";
    }
    showError(message);
  } finally {
    setSubmitting(false);
  }
});

if (!firebaseReady) {
  configNotice.hidden = false;
  if (usingEmulators) {
    console.warn("Firebase emulator mode requested, but Firebase is not ready.");
  }
}

syncServiceUI();
