import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

// --------------------------------------------------------
// CONFIGURE FIREBASE HERE
// --------------------------------------------------------
// Credentials extracted from the provided configuration
const firebaseConfig = {
  apiKey: "AIzaSyCIxX7nkn-vkGidiEJSZTZ607s2lwu4lXU",
  authDomain: "aerohub-4b9c8.firebaseapp.com",
  projectId: "aerohub-4b9c8",
  storageBucket: "aerohub-4b9c8.firebasestorage.app",
  messagingSenderId: "510469102894",
  appId: "1:510469102894:android:07260addd7e3b646da2ebf"
};

// --------------------------------------------------------
// AUTOMATIC MOCK DETECTION
// --------------------------------------------------------
// If the config is still default, we enable "Mock Mode" so the UI works
// without crashing.
export const isMockMode = firebaseConfig.apiKey === "YOUR_API_KEY";

let app;
let auth: any;
let db: any;
let functions: any;
let googleProvider: any;

if (!isMockMode) {
  try {
    // Prevent double initialization in strict mode
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app);
    functions = getFunctions(app);
    googleProvider = new GoogleAuthProvider();
    
    console.log("Firebase initialized successfully in REAL mode.");
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    // Fallback to mock mode if init crashes
    // @ts-ignore
    isMockMode = true; 
  }
} else {
  console.warn("⚠️ RUNNING IN MOCK MODE: Real authentication is disabled until you update lib/firebase.ts with valid credentials.");
}

export { auth, db, functions, googleProvider };