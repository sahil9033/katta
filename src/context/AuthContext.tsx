import {
  createContext,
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
import { auth, isFirebaseConfigured } from '../firebase'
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
  reloadUser: () => Promise<void>
  retryProfile: () => void
  saveOnboarding: (patch: Partial<AppUser>) => Promise<void>
  logOut: () => Promise<void>
  removeAccount: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<AppUser | null>(null)
  const [authResolved, setAuthResolved] = useState(false)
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
        signInWithEmailLink(auth, savedEmail, window.location.href)
          .then(() => {
            window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY)
            window.history.replaceState({}, document.title, window.location.pathname)
          })
          .catch((err) => {
            setError(authErrorMessage(codeFromError(err)))
          })
      } else {
        setPendingEmailLink(true)
      }
    }

    return onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user)
      setAuthResolved(true)
    })
  }, [])

  // Subscribe to the profile document once the email is verified.
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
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
        const { user } = await ensureUserProfile(firebaseUser.uid, {
          email: firebaseUser.email ?? ''
        })
        if (cancelled) return
        setProfile(user)
        setProfileLoading(false)
        unsub = subscribeUserProfile(firebaseUser.uid, (u) => setProfile(u))
      } catch (err) {
        if (!cancelled) {
          setError(authErrorMessage(codeFromError(err)))
          setProfileLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
      unsub()
    }
  }, [firebaseUser, profileNonce])

  const status: Status = useMemo(() => {
    if (!authResolved || profileLoading) return 'loading'
    if (!firebaseUser) return 'signed-out'
    if (!firebaseUser.emailVerified) return 'unverified'
    if (profile && !profile.onboardingComplete) return 'onboarding'
    if (!profile) return error ? 'error' : 'loading'
    return 'ready'
  }, [authResolved, profileLoading, firebaseUser, profile, error])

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
      await signInWithEmailLink(auth, email.trim().toLowerCase(), window.location.href)
      window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY)
      setPendingEmailLink(false)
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

  const reloadUser = async () => {
    if (!firebaseUser) return
    await firebaseUser.reload()
    setFirebaseUser(auth.currentUser)
  }

  const retryProfile = () => {
    setError(null)
    setProfileNonce((n) => n + 1)
  }

  const saveOnboarding = async (patch: Partial<AppUser>) => {
    if (!firebaseUser) return
    await updateUserProfile(firebaseUser.uid, patch)
    setProfile((prev) =>
      prev ? { ...prev, ...patch, onboardingComplete: true } : prev
    )
  }

  const logOut = async () => {
    await signOut(auth)
    setProfile(null)
    setError(null)
  }

  const removeAccount = async () => {
    if (!firebaseUser) return
    await deleteUserData(firebaseUser.uid)
    await deleteUser(firebaseUser)
    setProfile(null)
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
