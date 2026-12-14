import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthError, Session } from '@supabase/supabase-js'
import { appRedirectUrl, supabase, supabaseConfigured } from '../lib/supabase'
import { parseAuthLinkHash, type PendingAuthLink } from '../lib/authLinks'
import { AuthContext, type AuthValue } from './context'

function safeError(error: AuthError | Error): string {
  const message = error.message.toLowerCase()
  if (message.includes('invalid login credentials')) return 'Неверный email или пароль.'
  if (message.includes('already registered')) return 'Этот email уже зарегистрирован. Попробуйте войти.'
  if (message.includes('password')) return 'Пароль должен содержать не менее 8 символов.'
  if (message.includes('rate limit')) return 'Слишком много попыток. Попробуйте позже.'
  return error.message
}

function readPendingLink(): PendingAuthLink | null {
  const pendingLink = parseAuthLinkHash(window.location.hash)
  if (!pendingLink) return null
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  return pendingLink
}

const pendingLinkAtLoad = readPendingLink()

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [pendingLink, setPendingLink] = useState<PendingAuthLink | null>(pendingLinkAtLoad)
  const [recovery, setRecovery] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(safeError(sessionError))
      setSession(data.session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  async function run(action: () => Promise<{ error: AuthError | null }>): Promise<boolean> {
    setError(null)
    try {
      const result = await action()
      if (result.error) throw result.error
      return true
    } catch (cause) {
      setError(safeError(cause instanceof Error ? cause : new Error('Не удалось выполнить запрос.')))
      return false
    }
  }

  const value = useMemo<AuthValue>(() => ({
    user: session?.user ?? null,
    loading,
    configured: supabaseConfigured,
    pendingLink,
    recovery,
    error,
    clearError: () => setError(null),
    signUp: async (email, password) => {
      setError(null)
      try {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email, password, options: { emailRedirectTo: appRedirectUrl() },
        })
        if (signUpError) throw signUpError
        return data.session ? 'signed-in' : 'confirmation-required'
      } catch (cause) {
        setError(safeError(cause instanceof Error ? cause : new Error('Не удалось выполнить запрос.')))
        return 'error'
      }
    },
    signIn: (email, password) => run(() => supabase.auth.signInWithPassword({ email, password })),
    signOut: async () => { await supabase.auth.signOut(); setSession(null); setRecovery(false) },
    requestPasswordReset: (email) => run(() => supabase.auth.resetPasswordForEmail(email, { redirectTo: appRedirectUrl() })),
    verifyPendingLink: async () => {
      if (!pendingLink) return false
      const ok = await run(() => supabase.auth.verifyOtp({ token_hash: pendingLink.tokenHash, type: pendingLink.type }))
      if (ok) {
        setPendingLink(null)
        if (pendingLink.type === 'recovery') setRecovery(true)
      }
      return ok
    },
    updatePassword: async (password) => {
      const ok = await run(() => supabase.auth.updateUser({ password }))
      if (ok) setRecovery(false)
      return ok
    },
    dismissPendingLink: () => setPendingLink(null),
  // run is intentionally represented through stable operations and state dependencies.
  }), [session, loading, pendingLink, recovery, error])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
