import type { Payload } from 'payload'
import { parseContact } from './contact'
import { digest, IntakeError, requestIdPattern, testSecret, verifyIntakeChallenge } from './intake-verification'

export { IntakeError, readIntakeBody, digest } from './intake-verification'
export const CONTACT_DOMAIN = 'law.pro.vn'

export function parseIntake(input: unknown) {
  const contact = parseContact(input)
  if (!contact) throw new IntakeError(400, 'invalid_input')
  const body = input as Record<string, unknown>
  if (typeof body.requestId !== 'string' || !requestIdPattern.test(body.requestId)
    || typeof body.token !== 'string' || !body.token.trim() || body.token.length > 2048
    || Object.values(contact).some(value => typeof value === 'string' && /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))) {
    throw new IntakeError(400, 'invalid_input')
  }
  return { contact: contact, requestId: body.requestId.toLowerCase(), token: body.token.trim() }
}

export async function saveIntake(input: unknown, options: {
  payload: Payload; limiter: RateLimit; secret?: string; environment: string; action: string; transport?: typeof fetch
  attribution?: { sourceUrl?: string; acceptLanguage?: string; userAgent?: string }
}) {
  const { contact, requestId, token } = parseIntake(input)
  const { payload, secret, environment, action } = options
  if (!secret || (environment === 'production' && testSecret.test(secret))
    || (!action && (environment === 'production' || !testSecret.test(secret)))) throw new IntakeError(503, 'intake_unavailable')
  const settings = await payload.findGlobal({ slug: 'contact-settings', overrideAccess: true, depth: 0 })
  if (!settings.enabled || !settings.turnstileSiteKey || !settings.notificationEmail) throw new IntakeError(503, 'intake_unavailable')
  if (!(await options.limiter.limit({ key: 'contact:' + await digest(contact.email.toLowerCase()) })).success) throw new IntakeError(429, 'rate_limited')
  const hostnames = [CONTACT_DOMAIN, 'www.' + CONTACT_DOMAIN]
  // Extra exact hostnames set by an admin in the CMS (for example the workers.dev address
  // while the public domain still points at the old host). Admin-only field; empty by default.
  hostnames.push(...(settings.previewHostnames || []))
  await verifyIntakeChallenge({ secret, token, action, hostnames }, options.transport)
  const fingerprint = await digest(JSON.stringify(contact))
  const existing = async () => (await payload.find({ collection: 'contact-submissions', overrideAccess: true,
    depth: 0, limit: 1, where: { requestId: { equals: requestId } } })).docs[0]
  const previous = await existing()
  if (previous) {
    if (previous.requestHash !== fingerprint) throw new IntakeError(409, 'request_conflict')
    return { id: previous.id, duplicate: true }
  }
  try {
    const saved = await payload.create({ collection: 'contact-submissions', overrideAccess: true,
      context: { verifiedIntake: true }, data: {
        ...contact, ...options.attribution, requestId, requestHash: fingerprint, submittedAt: new Date().toISOString(), status: 'new',
        notificationEmail: settings.notificationEmail, notificationDomain: CONTACT_DOMAIN,
        notificationStatus: 'pending', notificationAttempts: 0, notificationDueAt: new Date().toISOString(),
      } })
    if (!Number.isSafeInteger(saved.id) || saved.id <= 0) throw new Error('Unconfirmed write')
    return { id: saved.id, duplicate: false }
  } catch (error) {
    // D1's unique request ID arbitrates two verified requests that raced.
    const winner = await existing()
    if (winner?.requestHash === fingerprint) return { id: winner.id, duplicate: true }
    if (winner) throw new IntakeError(409, 'request_conflict')
    throw error
  }
}
