import { describe, expect, it } from 'vitest'
import { parseAuthLinkHash } from '../src/lib/authLinks'
import { createPhotoId } from '../src/lib/cloudDiary'

describe('Supabase authentication links', () => {
  it('accepts only email confirmation and password recovery hashes', () => {
    expect(parseAuthLinkHash('#token_hash=one&type=email')).toEqual({ tokenHash: 'one', type: 'email' })
    expect(parseAuthLinkHash('#token_hash=two&type=recovery')).toEqual({ tokenHash: 'two', type: 'recovery' })
    expect(parseAuthLinkHash('#access_token=secret&type=signup')).toBeNull()
    expect(parseAuthLinkHash('#token_hash=one&type=invite')).toBeNull()
    expect(parseAuthLinkHash('#type=email')).toBeNull()
  })

  it('creates a UUID-shaped key compatible with the private photo bucket policy', () => {
    expect(createPhotoId()).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)
  })
})
