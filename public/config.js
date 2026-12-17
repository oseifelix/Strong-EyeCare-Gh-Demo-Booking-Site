/**
 * Strong Eye Care — public runtime configuration.
 *
 * These values are safe to ship in a static site: the Firebase web config is a
 * public identifier, not a secret, and access is controlled by Firestore rules.
 *
 * Setup steps are in SETUP.md.
 */

export const firebaseConfig = {
  apiKey: "AIzaSyCp-q7apPbbeazVk2xwOU_0ERQs3DcefLk",
  authDomain: "strong-eye-care-gh.firebaseapp.com",
  projectId: "strong-eye-care-gh",
  storageBucket: "strong-eye-care-gh.firebasestorage.app",
  messagingSenderId: "449908057723",
  appId: "1:449908057723:web:51a2b84ac4f9a284e9a4de"
};

/**
 * Google Apps Script Web App URL used for Google Sheets logging + confirmation
 * emails. Leave blank until the script is deployed. Firestore remains the
 * source of truth even if this webhook is unreachable.
 */
export const APPS_SCRIPT_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbwoeDhkxmF4m6GoH33j4TqpmVXgfck_yVw5piglg1BPJcOD17U3hM84BPzrl_-91mAKWg/exec";

/** Clinic details used in confirmations and exported records. */
export const CLINIC = {
  name: "Strong Eye Care",
  phoneDisplay: "024 284 5206",
  phoneE164: "+233242845206",
  address: "Anloga Junction, Opposite Iron Birds Co Ltd, Kumasi, Ghana",
  timeZone: "Africa/Accra",
};

/**
 * Set to true only if you want every local run to use the Firebase Emulator
 * Suite. You can also append ?emulators=1 to either page URL. Production
 * deployments should keep this false.
 */
export const USE_FIREBASE_EMULATORS = false;

export const EMULATOR_HOST = "127.0.0.1";
export const EMULATOR_PORTS = {
  firestore: 8080,
  auth: 9099,
};
