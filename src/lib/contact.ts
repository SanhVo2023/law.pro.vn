export const matterTypes = ['civil', 'land', 'family', 'corporate', 'criminal', 'labor', 'other'] as const
type MatterType = typeof matterTypes[number]
type Contact = { name: string; email: string; message: string; phone?: string; matterType: MatterType; language: 'vi' | 'en' }

export function parseContact(input: unknown): Contact | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const body = input as Record<string, unknown>
  for (const key of ['name', 'email', 'message', 'phone', 'matterType', 'language']) {
    if (body[key] !== undefined && body[key] !== null && typeof body[key] !== 'string') return null
  }
  const text = (key: string) => typeof body[key] === 'string' ? body[key].trim() : ''
  const name = text('name')
  const email = text('email')
  const message = text('message')
  const phone = text('phone')
  const matterType = text('matterType') || 'other'
  const language = text('language') || 'vi'
  if (!name || !email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
  if (name.length > 200 || email.length > 200 || message.length > 5000 || phone.length > 40) return null
  if (!matterTypes.includes(matterType as MatterType) || !['vi', 'en'].includes(language)) return null
  return { name, email, message, phone: phone || undefined, matterType: matterType as MatterType, language: language as 'vi' | 'en' }
}

/**
 * Honeypot and timing check, taken from lawyer.id.vn's proven intake: a filled
 * hidden `company` field, or a form sent under 2.5 seconds after it appeared,
 * is answered quietly and never saved.
 */
export function isIgnoredContact(input: unknown): boolean {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  const body = input as Record<string, unknown>
  return (typeof body.company === 'string' && !!body.company.trim()) ||
    (typeof body.elapsedMs === 'number' && body.elapsedMs < 2500)
}
