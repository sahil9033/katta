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
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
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

type Status = 'loading' | 'signed-out' | 'unverified' | 'onboarding' | 'ready'

interface AuthContextValue {
  firebaseUser: User | null
  profile: AppUser | null
  status: Status
  configured: boolean
  error: string | null
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  resendVerification: () => Promise<void>
  reloadUser: () => Promise<void>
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
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthResolved(true)
      return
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
      return
    }
    let unsub = () => {}
    let cancelled = false
    setProfileLoading(true)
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
  }, [firebaseUser])

  const status: Status = useMemo(() => {
    if (!authResolved || profileLoading) return 'loading'
    if (!firebaseUser) return 'signed-out'
    if (!firebaseUser.emailVerified) return 'unverified'
    if (profile && !profile.onboardingComplete) return 'onboarding'
    if (!profile) return 'loading'
    return 'ready'
  }, [authResolved, profileLoading, firebaseUser, profile])

  const signUp = async (email: string, password: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    if (password.length < 6) throw new Error('Use at least 6 characters for your password.')
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
      await sendEmailVerification(cred.user)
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

  const resendVerification = async () => {
    if (!firebaseUser) return
    await sendEmailVerification(firebaseUser)
  }

  const reloadUser = async () => {
    if (!firebaseUser) return
    await firebaseUser.reload()
    setFirebaseUser(auth.currentUser)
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
    signUp,
    signIn,
    resendVerification,
    reloadUser,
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
