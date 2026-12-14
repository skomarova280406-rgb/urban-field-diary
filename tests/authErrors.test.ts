import { expect, it } from 'vitest'
import { safeError } from '../src/auth/errors'

it('показывает понятную ошибку при ограничении отправки писем', () => {
  for (const error of [Object.assign(new Error('unavailable'), { status: 429 }), Object.assign(new Error('unavailable'), { code: 'over_email_send_rate_limit' })]) {
    expect(safeError(error)).toContain('лимит отправки писем')
  }
})
