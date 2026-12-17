import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getFirestore,
  connectFirestoreEmulator,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {
  getAuth,
  connectAuthEmulator,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  firebaseConfig,
  USE_FIREBASE_EMULATORS,
  EMULATOR_HOST,
  EMULATOR_PORTS,
} from "../config.js";

const params = new URLSearchParams(window.location.search);
export const usingEmulators =
  USE_FIREBASE_EMULATORS || params.get("emulators") === "1";

function looksLikePlaceholder(value) {
  return !value || /PASTE_|REPLACE_|YOUR_/i.test(String(value));
}

export const firebaseConfigured = Boolean(
  firebaseConfig &&
    !looksLikePlaceholder(firebaseConfig.apiKey) &&
    !looksLikePlaceholder(firebaseConfig.authDomain) &&
    !looksLikePlaceholder(firebaseConfig.projectId) &&
    !looksLikePlaceholder(firebaseConfig.storageBucket) &&
    !looksLikePlaceholder(firebaseConfig.messagingSenderId) &&
    !looksLikePlaceholder(firebaseConfig.appId)
);

export const firebaseReady = firebaseConfigured || usingEmulators;

export let app = null;
export let db = null;
export let auth = null;

if (firebaseReady) {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);

  if (usingEmulators) {
    connectFirestoreEmulator(
      db,
      EMULATOR_HOST,
      EMULATOR_PORTS.firestore
    );
    connectAuthEmulator(
      auth,
      `http://${EMULATOR_HOST}:${EMULATOR_PORTS.auth}`,
      { disableWarnings: true }
    );
  }
}
