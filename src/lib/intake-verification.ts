export class IntakeError extends Error {
  constructor(public status: number, public code: string) { super(code) }
}

export const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const testSecret = /^[123]x0+AA$/
export const INTAKE_BODY_LIMIT = 32768

export async function readIntakeBody(request: Request): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new IntakeError(415, 'json_required')
  if (Number(request.headers.get('content-length')) > INTAKE_BODY_LIMIT) throw new IntakeError(413, 'body_too_large')
  const reader = request.body?.getReader()
  if (!reader) throw new IntakeError(400, 'invalid_input')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > INTAKE_BODY_LIMIT) { await reader.cancel(); throw new IntakeError(413, 'body_too_large') }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
  catch { throw new IntakeError(400, 'invalid_input') }
}

export async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifyIntakeChallenge(options: {
  secret: string; token: string; action: string; hostnames: string[]
}, transport: typeof fetch = fetch) {
  let response: Response
  try {
    response = await transport('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: options.secret, response: options.token, idempotency_key: crypto.randomUUID() }),
      signal: AbortSignal.timeout(10000),
    })
  } catch { throw new IntakeError(503, 'verification_unavailable') }
  if (!response.ok) throw new IntakeError(503, 'verification_unavailable')
  let result: { success?: boolean; hostname?: string; action?: string }
  try { result = await response.json() } catch { throw new IntakeError(503, 'verification_unavailable') }
  if (result.success !== true || (result.action ?? '') !== options.action || !options.hostnames.includes(result.hostname || '')) throw new IntakeError(400, 'verification_failed')
}
