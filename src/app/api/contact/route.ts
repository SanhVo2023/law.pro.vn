import { getPayloadClient } from '@/lib/payload'
import { getBindings } from '@/lib/cloudflare'
import { digest, IntakeError, readIntakeBody, saveIntake } from '@/lib/intake'
import { isIgnoredContact } from '@/lib/contact'

export const dynamic = 'force-dynamic'

const messages: Record<string, string> = {
  invalid_input: 'Check your name, email and message before trying again.',
  verification_failed: 'Complete a fresh verification before sending again.',
  verification_unavailable: 'Verification is temporarily unavailable. Your details are still here.',
  rate_limited: 'Please wait one minute before trying again.',
  request_conflict: 'The earlier enquiry was saved with different details. Contact us directly to update it.',
  body_too_large: 'Please send a shorter summary.',
  json_required: 'Invalid request format.',
}

export async function POST(request: Request) {
  let stage = 'bindings'
  try {
    const env = await getBindings()
    stage = 'ingress'
    const ip = request.headers.get('cf-connecting-ip') || 'local-or-service'
    if (!(await env.INTAKE_INGRESS.limit({ key: await digest(ip) })).success) throw new IntakeError(429, 'rate_limited')
    stage = 'body'
    const body = await readIntakeBody(request)
    if (isIgnoredContact(body)) return Response.json({ success: false, ignored: true }, { status: 202, headers: { 'Cache-Control': 'no-store' } })
    stage = 'save'
    const saved = await saveIntake(body, { payload: await getPayloadClient(), limiter: env.INTAKE_CONTACT,
      secret: process.env.TURNSTILE_SECRET_KEY, environment: env.APOLO_ENVIRONMENT, action: env.TURNSTILE_ACTION,
      attribution: {
        sourceUrl: request.headers.get('referer')?.slice(0, 2048) || undefined,
        acceptLanguage: request.headers.get('accept-language')?.slice(0, 512) || undefined,
        userAgent: request.headers.get('user-agent')?.slice(0, 1024) || undefined,
      },
    })
    return Response.json({ success: true, id: saved.id }, { status: saved.duplicate ? 200 : 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const known = error instanceof IntakeError
    if (!known) console.error(JSON.stringify({ event: 'contact_unavailable', stage }))
    const code = known ? error.code : 'intake_unavailable'
    return Response.json({ success: false, code, error: messages[code] || 'Your enquiry could not be confirmed. Try again or contact us directly.' }, {
      status: known ? error.status : 503,
      headers: { 'Cache-Control': 'no-store', ...(known && error.status === 429 ? { 'Retry-After': '60' } : {}) },
    })
  }
}
