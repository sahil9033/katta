import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getDatabase, type Database } from 'firebase/database'
import { getStorage, type FirebaseStorage } from 'firebase/storage'

// Firebase is configured from build-time env vars (see .env.example).
// Analytics is intentionally NOT initialised — the app is private by default.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.databaseURL
)

let app: FirebaseApp | undefined
let authInstance: Auth | undefined
let dbInstance: Database | undefined
let storageInstance: FirebaseStorage | undefined

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig)
  authInstance = getAuth(app)
  dbInstance = getDatabase(app)
  storageInstance = getStorage(app)
} else {
  // Fail loudly in the console but let the UI render a setup message.
  console.error(
    '[Katta] Firebase is not configured. Copy .env.example to .env and add your project keys.'
  )
}

export const auth = authInstance as Auth
export const db = dbInstance as Database
export const storage = storageInstance as FirebaseStorage

export const MODERATOR_EMAILS = (import.meta.env.VITE_MODERATOR_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)

/**
 * Returns true only for emails explicitly listed in VITE_MODERATOR_EMAILS.
 * Moderator status is set by an admin (Firebase console) and can never be
 * self-granted from the client.
 */
export function isModeratorEmail(email: string): boolean {
  const lower = email.trim().toLowerCase()
  return MODERATOR_EMAILS.includes(lower)
}
