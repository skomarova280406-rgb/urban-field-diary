export type AuthLinkType = 'email' | 'recovery'
export interface PendingAuthLink { tokenHash: string; type: AuthLinkType }

export function parseAuthLinkHash(hash: string): PendingAuthLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  if (!tokenHash || (type !== 'email' && type !== 'recovery')) return null
  return { tokenHash, type }
}
