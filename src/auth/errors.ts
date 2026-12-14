import type { AuthError } from '@supabase/supabase-js'

export function safeError(error: AuthError | Error): string {
  const message = error.message.toLowerCase()
  if (('status' in error && error.status === 429) || ('code' in error && error.code === 'over_email_send_rate_limit') || message.includes('rate limit')) return 'Временно достигнут лимит отправки писем. Подождите и попробуйте позже.'
  if (message.includes('invalid login credentials')) return 'Неверный email или пароль.'
  if (message.includes('already registered')) return 'Этот email уже зарегистрирован. Попробуйте войти.'
  if (message.includes('password')) return 'Пароль должен содержать не менее 8 символов.'
  return error.message
}
