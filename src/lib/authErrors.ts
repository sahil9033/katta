import { EMAIL_DOMAIN } from '../data/constants'

/** Returns an error string, or null when the email is acceptable. */
export function validateCollegeEmail(email: string): string | null {
  const value = email.trim().toLowerCase()
  if (!value) return 'Enter your college email.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'That does not look like an email.'
  if (!value.endsWith(`@${EMAIL_DOMAIN}`)) return `Use your @${EMAIL_DOMAIN} email.`
  return null
}

export function isCollegeEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${EMAIL_DOMAIN}`)
}

/** Maps Firebase auth error codes to short, plain messages. */
export function authErrorMessage(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'That email address is not valid.'
    case 'auth/email-already-in-use':
      return 'An account already uses this email. Try logging in.'
    case 'auth/weak-password':
      return 'Use at least 6 characters for your password.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a minute and try again.'
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again.'
    case 'auth/operation-not-allowed':
      return 'Email sign-in is not enabled in Firebase yet.'
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This link has expired or was already used. Request a new one.'
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return 'This site’s address is not authorized in Firebase. Add it under Firebase → Authentication → Settings → Authorized domains.'
    case 'auth/quota-exceeded':
      return 'Too many emails requested. Wait a few minutes and try again.'
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact a moderator.'
    case 'auth/requires-recent-login':
      return 'Please log in again to continue.'
    case 'auth/operation-not-supported-in-this-environment':
      return 'This sign-in method is not supported in this browser. Open the site in Chrome or Safari.'
    case 'auth/internal-error':
    case 'auth/argument-error':
      return 'Sign-in could not start. Reload the page and try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

export function codeFromError(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code: unknown }).code)
    : 'unknown'
}
