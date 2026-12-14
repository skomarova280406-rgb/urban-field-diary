import { createContext } from 'react'
import type { User } from '@supabase/supabase-js'
import type { PendingAuthLink } from '../lib/authLinks'

export interface AuthValue {
  user: User | null
  demo: boolean
  enterDemo: () => void
  loading: boolean
  configured: boolean
  pendingLink: PendingAuthLink | null
  recovery: boolean
  error: string | null
  clearError: () => void
  signUp: (email: string, password: string) => Promise<'signed-in' | 'confirmation-required' | 'error'>
  signIn: (email: string, password: string) => Promise<boolean>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<boolean>
  verifyPendingLink: () => Promise<boolean>
  updatePassword: (password: string) => Promise<boolean>
  dismissPendingLink: () => void
}

export const AuthContext = createContext<AuthValue | null>(null)
