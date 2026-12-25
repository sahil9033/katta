import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signOut,
  type User
} from 'firebase/auth'
import { goOffline, goOnline } from 'firebase/database'
import { auth, db, isFirebaseConfigured } from '../firebase'
import { validateCollegeEmail, codeFromError, authErrorMessage } from '../lib/authErrors'
import {
  deleteUserData,
  ensureUserProfile,
  subscribeUserProfile,
  updateUserProfile
} from '../lib/firestore'
import type { AppUser } from '../data/types'

const EMAIL_LINK_STORAGE_KEY = 'katta_email_for_signin'

type Status = 'loading' | 'signed-out' | 'unverified' | 'onboarding' | 'ready' | 'error'

interface AuthContextValue {
  firebaseUser: User | null
  profile: AppUser | null
  status: Status
  configured: boolean
  error: string | null
  pendingEmailLink: boolean
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  sendEmailLink: (email: string) => Promise<void>
  completeEmailLink: (email: string) => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  resendVerification: () => Promise<void>
  reloadUser: () => Promise<boolean>
  retryProfile: () => void
  saveOnboarding: (patch: Partial<AppUser>) => Promise<void>
  logOut: () => Promise<void>
  removeAccount: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function isPermissionError(err: unknown): boolean {
  const code = codeFromError(err).toLowerCase()
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase()
  return (
    code.includes('permission') ||
    msg.includes('permission_denied') ||
    msg.includes('permission denied')
  )
}

function profileErrorMessage(err: unknown): string {
  const code = codeFromError(err)
  if (code.startsWith('auth/')) return authErrorMessage(code)
  if (isPermissionError(err)) {
    return 'Permission denied while loading your profile. Make sure your @pvppcoe.ac.in email is verified, then tap Retry.'
  }
  const detail = err instanceof Error && err.message ? ` (${err.message})` : ''
  return `Could not load your profile${detail}. Please try again.`
}

/** Forces RTDB to pick up a freshly-verified ID token immediately. */
async function refreshVerifiedToken(user: User): Promise<void> {
  await user.getIdToken(true)
  if (db) {
    goOffline(db)
    goOnline(db)
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [emailVerified, setEmailVerified] = useState(false)
  const [profile, setProfile] = useState<AppUser | null>(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [emailLinkBusy, setEmailLinkBusy] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileNonce, setProfileNonce] = useState(0)
  const [pendingEmailLink, setPendingEmailLink] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthResolved(true)
      return
    }

    // Complete passwordless email-link sign-in if the user arrived via an email link.
    if (isSignInWithEmailLink(auth, window.location.href)) {
      const savedEmail = window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY)
      if (savedEmail) {
        setEmailLinkBusy(true)
        signInWithEmailLink(auth, savedEmail, window.location.href)
          .then(async (cred) => {
            window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY)
            await cred.user.getIdToken(true)
            setFirebaseUser(cred.user)
            setEmailVerified(cred.user.emailVerified)
            window.history.replaceState({}, document.title, window.location.pathname)
          })
          .catch((err) => {
            setError(authErrorMessage(codeFromError(err)))
          })
          .finally(() => {
            setEmailLinkBusy(false)
          })
      } else {
        setPendingEmailLink(true)
      }
    }

    return onAuthStateChanged(auth, async (user) => {
      if (user && !user.emailVerified) {
        // Reload once on mount/auth change in case the user just verified in another tab.
        try {
          await user.reload()
          if (user.emailVerified) {
            await user.getIdToken(true)
          }
        } catch {
          // Ignore transient reload errors.
        }
      }
      const current = auth.currentUser ?? user
      setFirebaseUser(current)
      setEmailVerified(Boolean(current?.emailVerified))
      setAuthResolved(true)
    })
  }, [])

  // Subscribe to the profile document once the email is verified.
  useEffect(() => {
    if (!firebaseUser || !emailVerified) {
      setProfile(null)
      setProfileLoading(false)
      return
    }
    let unsub = () => {}
    let cancelled = false
    setProfileLoading(true)
    setError(null)
    ;(async () => {
      try {
        // Ensure the ID token reflects email_verified: true before hitting RTDB rules.
        const tokenResult = await firebaseUser.getIdTokenResult()
        if (!tokenResult.claims.email_verified || profileNonce > 0) {
          await refreshVerifiedToken(firebaseUser)
        }
        let result
        try {
          result = await ensureUserProfile(firebaseUser.uid, {
            email: firebaseUser.email ?? ''
          })
        } catch (firstErr) {
          if (!isPermissionError(firstErr)) throw firstErr
          // RTDB socket may still hold the pre-verification token; refresh & retry once.
          await refreshVerifiedToken(firebaseUser)
          await new Promise((r) => setTimeout(r, 350))
          result = await ensureUserProfile(firebaseUser.uid, {
            email: firebaseUser.email ?? ''
          })
        }
        if (cancelled) return
        setProfile(result.user)
        setProfileLoading(false)
        unsub = subscribeUserProfile(firebaseUser.uid, (u) => {
          if (u) setProfile(u)
        })
      } catch (err) {
        if (!cancelled) {
          console.error('[Katta] Failed to load profile:', err)
          setError(profileErrorMessage(err))
          setProfileLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
      unsub()
    }
  }, [firebaseUser, emailVerified, profileNonce])

  const status: Status = useMemo(() => {
    if (!authResolved || emailLinkBusy || profileLoading) return 'loading'
    if (!firebaseUser) return 'signed-out'
    if (!emailVerified) return 'unverified'
    if (profile && !profile.onboardingComplete) return 'onboarding'
    if (!profile) return error ? 'error' : 'loading'
    return 'ready'
  }, [authResolved, emailLinkBusy, profileLoading, firebaseUser, emailVerified, profile, error])

  const signUp = async (email: string, password: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    if (password.length < 6) throw new Error('Use at least 6 characters for your password.')
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
      await sendEmailVerification(cred.user, {
        url: window.location.origin
      })
    } catch (err) {
      const message = authErrorMessage(codeFromError(err))
      setError(message)
      throw new Error(message)
    }
  }

  const signIn = async (email: string, password: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
    } catch (err) {
      const message = authErrorMessage(codeFromError(err))
      setError(message)
      throw new Error(message)
    }
  }

  const sendEmailLink = async (email: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    const cleanEmail = email.trim().toLowerCase()
    try {
      await sendSignInLinkToEmail(auth, cleanEmail, {
        url: `${window.location.origin}/login`,
        handleCodeInApp: true
      })
      window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, cleanEmail)
    } catch (err) {
      const message = authErrorMessage(codeFromError(err))
      setError(message)
      throw new Error(message)
    }
  }

  const completeEmailLink = async (email: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    try {
      const cred = await signInWithEmailLink(auth, email.trim().toLowerCase(), window.location.href)
      window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY)
      setPendingEmailLink(false)
      await cred.user.getIdToken(true)
      setFirebaseUser(cred.user)
      setEmailVerified(cred.user.emailVerified)
      window.history.replaceState({}, document.title, window.location.pathname)
    } catch (err) {
      const message = authErrorMessage(codeFromError(err))
      setError(message)
      throw new Error(message)
    }
  }

  const sendPasswordReset = async (email: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase(), {
        url: `${window.location.origin}/login`
      })
    } catch (err) {
      const message = authErrorMessage(codeFromError(err))
      setError(message)
      throw new Error(message)
    }
  }

  const resendVerification = async () => {
    if (!firebaseUser) return
    await sendEmailVerification(firebaseUser, {
      url: window.location.origin
    })
  }

  const reloadUser = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser ?? firebaseUser
    if (!user) return false
    await user.reload()
    const current = auth.currentUser ?? user
    const verified = Boolean(current.emailVerified)
    if (verified) {
      await refreshVerifiedToken(current)
      setFirebaseUser(current)
      setEmailVerified(true)
    }
    return verified
  }, [firebaseUser])

  const retryProfile = () => {
    setError(null)
    setProfileNonce((n) => n + 1)
  }

  const saveOnboarding = async (patch: Partial<AppUser>) => {
    if (!firebaseUser) return
    const fullPatch = { ...patch, onboardingComplete: true }
    await updateUserProfile(firebaseUser.uid, fullPatch)
    setProfile((prev) => (prev ? { ...prev, ...fullPatch } : prev))
  }

  const logOut = async () => {
    await signOut(auth)
    setProfile(null)
    setEmailVerified(false)
    setError(null)
  }

  const removeAccount = async () => {
    if (!firebaseUser) return
    await deleteUserData(firebaseUser.uid)
    await deleteUser(firebaseUser)
    setProfile(null)
    setEmailVerified(false)
  }

  const value: AuthContextValue = {
    firebaseUser,
    profile,
    status,
    configured: isFirebaseConfigured,
    error,
    pendingEmailLink,
    signUp,
    signIn,
    sendEmailLink,
    completeEmailLink,
    sendPasswordReset,
    resendVerification,
    reloadUser,
    retryProfile,
    saveOnboarding,
    logOut,
    removeAccount
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
