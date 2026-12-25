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
    default:
      return 'Something went wrong. Please try again.'
  }
}

export function codeFromError(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code: unknown }).code)
    : 'unknown'
}
