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
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User
} from 'firebase/auth'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { auth, isFirebaseConfigured } from '../firebase'
import { validateCollegeEmail, codeFromError, authErrorMessage } from '../lib/authErrors'
import {
  deleteUserAccountData,
  ensureUserProfile,
  isModeratorUser,
  subscribeUserProfile,
  updateUserProfile
} from '../lib/firestore'
import type { UserProfile } from '../data/types'

type Status = 'loading' | 'signed-out' | 'unverified' | 'error' | 'onboarding' | 'ready'

interface AuthContextValue {
  firebaseUser: User | null
  profile: UserProfile | null
  isModerator: boolean
  status: Status
  configured: boolean
  error: string | null
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  resendVerification: () => Promise<void>
  reloadUser: () => Promise<boolean>
  retryProfile: () => void
  saveOnboarding: (patch: Partial<UserProfile>) => Promise<void>
  logOut: () => Promise<void>
  removeAccount: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

interface NativeOAuthResult {
  idToken?: string
  cancelled?: boolean
  error?: string
}

interface KattaWindowBridge {
  kattaNative?: {
    platform?: string
    signInWithGoogle?: (clientId: string) => Promise<NativeOAuthResult>
  }
}

const KattaAuthPlugin = registerPlugin<{
  signInWithGoogle: (opts: { serverClientId?: string; clientId?: string }) => Promise<NativeOAuthResult>
}>('KattaAuth')

export function isNativeAuthPlatform(): boolean {
  return Capacitor.isNativePlatform() || window.location.protocol === 'katta:'
}

function emailActionOrigin(): string {
  return isNativeAuthPlatform() ? 'https://www.vpp-katta.workers.dev' : window.location.origin
}

function profileErrorMessage(err: unknown): string {
  const code = codeFromError(err)
  if (code.startsWith('auth/')) return authErrorMessage(code)
  const msg = err instanceof Error ? err.message : String(err)
  if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
    return 'Permission denied while loading your profile. Make sure your @pvppcoe.ac.in email is verified, then tap Retry.'
  }
  return `Could not load your profile (${msg || 'unknown error'}).`
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [emailVerified, setEmailVerified] = useState(false)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isModerator, setIsModerator] = useState(false)
  const [authResolved, setAuthResolved] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileNonce, setProfileNonce] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthResolved(true)
      return
    }
    return onAuthStateChanged(auth, async (user) => {
      if (user && !user.emailVerified) {
        try {
          await user.reload()
        } catch {
          // Ignore transient reload failure.
        }
      }
      const current = auth.currentUser ?? user
      setFirebaseUser(current)
      setEmailVerified(Boolean(current?.emailVerified))
      setError(null)
      setAuthResolved(true)
    })
  }, [])

  useEffect(() => {
    if (!firebaseUser || !emailVerified) {
      setProfile(null)
      setIsModerator(false)
      setProfileLoading(false)
      return
    }

    let unsub = () => {}
    let cancelled = false
    setProfileLoading(true)
    setError(null)

    ;(async () => {
      try {
        const token = await firebaseUser.getIdTokenResult()
        if (!token.claims.email_verified || profileNonce > 0) {
          await firebaseUser.getIdToken(true)
        }
        const [{ user }, mod] = await Promise.all([
          ensureUserProfile(firebaseUser.uid, firebaseUser.email ?? ''),
          isModeratorUser(firebaseUser.uid)
        ])
        if (cancelled) return
        setProfile(user)
        setIsModerator(mod)
        setProfileLoading(false)
        unsub = subscribeUserProfile(firebaseUser.uid, (u) => {
          if (u) setProfile(u)
        })
      } catch (err) {
        if (!cancelled) {
          console.error('[Katta] Profile load failed:', err)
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
    if (!authResolved || profileLoading) return 'loading'
    if (!firebaseUser) return 'signed-out'
    if (!emailVerified) return 'unverified'
    if (error && !profile) return 'error'
    if (profile && !profile.onboardingComplete) return 'onboarding'
    if (!profile) return 'loading'
    return 'ready'
  }, [authResolved, profileLoading, firebaseUser, emailVerified, error, profile])

  const signUp = async (email: string, password: string) => {
    setError(null)
    const domainError = validateCollegeEmail(email)
    if (domainError) throw new Error(domainError)
    if (password.length < 6) throw new Error('Use at least 6 characters for your password.')
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
      await sendEmailVerification(cred.user, { url: emailActionOrigin() })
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

  const signInWithGoogle = async () => {
    setError(null)
    if (isNativeAuthPlatform()) {
      const bridge = (window as unknown as KattaWindowBridge).kattaNative
      let res: NativeOAuthResult
      if (bridge?.signInWithGoogle) {
        const clientId = (import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_ID as string | undefined) ?? ''
        res = await bridge.signInWithGoogle(clientId)
      } else if (Capacitor.isNativePlatform()) {
        const serverClientId =
          (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined) ??
          (import.meta.env.VITE_GOOGLE_ANDROID_CLIENT_ID as string | undefined) ??
          ''
        res = await KattaAuthPlugin.signInWithGoogle({ serverClientId })
      } else {
        throw new Error('Native Google sign-in bridge is unavailable.')
      }

      if (res.cancelled) {
        const msg = 'Google sign-in was cancelled.'
        setError(msg)
        throw new Error(msg)
      }
      if (res.error || !res.idToken) {
        const msg = res.error || 'Could not complete native Google sign-in.'
        setError(msg)
        throw new Error(msg)
      }

      try {
        const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(res.idToken))
        const email = cred.user.email ?? ''
        const domainError = validateCollegeEmail(email)
        if (domainError) {
          await signOut(auth)
          throw new Error(domainError)
        }
        return
      } catch (err) {
        if (err instanceof Error && err.message.includes('pvppcoe.ac.in')) {
          setError(err.message)
          throw err
        }
        const message = authErrorMessage(codeFromError(err))
        setError(message)
        throw new Error(message)
      }
    }

    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ hd: 'pvppcoe.ac.in', prompt: 'select_account' })
    try {
      const cred = await signInWithPopup(auth, provider)
      const email = cred.user.email ?? ''
      const domainError = validateCollegeEmail(email)
      if (domainError) {
        await signOut(auth)
        throw new Error(domainError)
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('pvppcoe.ac.in')) {
        setError(err.message)
        throw err
      }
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
        url: `${emailActionOrigin()}/login`
      })
    } catch (err) {
      const message = authErrorMessage(codeFromError(err))
      setError(message)
      throw new Error(message)
    }
  }

  const resendVerification = async () => {
    if (!firebaseUser) return
    await sendEmailVerification(firebaseUser, { url: emailActionOrigin() })
  }

  const reloadUser = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser ?? firebaseUser
    if (!user) return false
    await user.reload()
    const current = auth.currentUser ?? user
    const verified = Boolean(current.emailVerified)
    if (verified) {
      await current.getIdToken(true)
      setFirebaseUser(current)
      setEmailVerified(true)
    }
    return verified
  }, [firebaseUser])

  const retryProfile = () => {
    setError(null)
    setProfileNonce((n) => n + 1)
  }

  const saveOnboarding = async (patch: Partial<UserProfile>) => {
    if (!firebaseUser) return
    const fullPatch = { ...patch, onboardingComplete: true }
    await updateUserProfile(firebaseUser.uid, fullPatch)
    setProfile((prev) => (prev ? { ...prev, ...fullPatch } : prev))
  }

  const logOut = async () => {
    await signOut(auth)
    setProfile(null)
    setIsModerator(false)
    setEmailVerified(false)
    setError(null)
  }

  const removeAccount = async () => {
    if (!firebaseUser) return
    await deleteUserAccountData(firebaseUser.uid)
    await deleteUser(firebaseUser)
    setProfile(null)
    setIsModerator(false)
    setEmailVerified(false)
  }

  const value: AuthContextValue = useMemo(
    () => ({
      firebaseUser,
      profile,
      isModerator,
      status,
      configured: isFirebaseConfigured,
      error,
      signUp,
      signIn,
      signInWithGoogle,
      sendPasswordReset,
      resendVerification,
      reloadUser,
      retryProfile,
      saveOnboarding,
      logOut,
      removeAccount
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [firebaseUser, profile, isModerator, status, error, reloadUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
