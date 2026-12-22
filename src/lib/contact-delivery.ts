import { sendViaGmail } from './gmail-smtp'

/** D1 is the durable outbox; Queue messages contain only a record ID. */
export interface ContactJob { id: number }
/**
 * Staff notifications go out through Gmail SMTP (owner's decision, 24/11/2026).
 * GMAIL_USER (the sending Gmail address) and GMAIL_APP_PASSWORD are Worker secrets;
 * EMAIL_FROM is the older plain var, used only when GMAIL_USER is not set.
 */
type DeliveryBindings = Pick<CloudflareEnv, 'D1' | 'CONTACT_NOTIFICATIONS'> & {
  EMAIL_FROM: string
  GMAIL_USER?: string
  GMAIL_APP_PASSWORD?: string
  /** Optional secret: where staff open the CMS while the public domain still points elsewhere. */
  CMS_ORIGIN?: string
  NEXT_PUBLIC_SITE_URL: string
}
const MAX_ATTEMPTS = 5
const LEASE_MS = 10 * 60 * 1000
const safeCodes = new Set(['E_VALIDATION_ERROR', 'E_FIELD_MISSING', 'E_SENDER_NOT_VERIFIED',
  'E_RECIPIENT_NOT_ALLOWED', 'E_RECIPIENT_SUPPRESSED', 'E_SENDER_DOMAIN_NOT_AVAILABLE',
  'E_CONTENT_TOO_LARGE', 'E_DELIVERY_FAILED', 'E_RATE_LIMIT_EXCEEDED', 'E_DAILY_LIMIT_EXCEEDED',
  'E_INTERNAL_SERVER_ERROR', 'configuration_missing', 'attempt_limit',
  'E_SMTP_AUTH', 'E_SMTP_REJECTED', 'E_SMTP_TEMPORARY'])
const permanentCodes = new Set(['E_VALIDATION_ERROR', 'E_FIELD_MISSING', 'E_SENDER_NOT_VERIFIED',
  'E_RECIPIENT_NOT_ALLOWED', 'E_RECIPIENT_SUPPRESSED', 'E_SENDER_DOMAIN_NOT_AVAILABLE',
  'E_CONTENT_TOO_LARGE', 'E_DELIVERY_FAILED', 'configuration_missing',
  'E_SMTP_AUTH', 'E_SMTP_REJECTED'])

interface OutboxRow {
  id: number
  notification_email: string
  notification_domain: string
  notification_attempts: number
}

const due = `((notification_status IN ('pending', 'retry') AND notification_due_at <= ?)
  OR (notification_status = 'sending' AND notification_lease_until <= ?))`

export async function dispatchContactNotifications(env: DeliveryBindings, now = new Date()) {
  const timestamp = now.toISOString()
  const records = await env.D1.prepare(`SELECT id, notification_due_at FROM contact_submissions
    WHERE ${due} ORDER BY notification_due_at LIMIT 50`).bind(timestamp, timestamp)
    .all<{ id: number; notification_due_at: string }>()
  if (!records.results.length) return 0
  await env.CONTACT_NOTIFICATIONS.sendBatch(records.results.map(row => ({ body: { id: row.id }, contentType: 'json' as const })))
  // Keep the due time intact until a consumer claims the record. If dispatch
  // succeeds but the consumer is unavailable, a later cron can safely requeue.
  console.log(JSON.stringify({ event: 'contact_notifications_dispatched', count: records.results.length }))
  return records.results.length
}

export async function deliverContactNotification(id: number, env: DeliveryBindings, now = new Date()) {
  if (!Number.isSafeInteger(id) || id <= 0) return 'ignored'
  const lease = crypto.randomUUID()
  const timestamp = now.toISOString()
  // A retry must wait for its backoff. The conditional UPDATE serializes duplicates.
  const row = await env.D1.prepare(`UPDATE contact_submissions SET notification_status = 'sending',
    notification_attempts = COALESCE(notification_attempts, 0) + 1,
    notification_lease = ?, notification_lease_until = ?, notification_failure = NULL
    WHERE id = ? AND (notification_status = 'pending'
      OR (notification_status = 'retry' AND notification_due_at <= ?)
      OR (notification_status = 'sending' AND notification_lease_until <= ?))
    RETURNING id, notification_email, notification_domain, notification_attempts`)
    .bind(lease, new Date(now.getTime() + LEASE_MS).toISOString(), id, timestamp, timestamp).first<OutboxRow>()
  if (!row) return 'ignored'
  try {
    if (row.notification_attempts > MAX_ATTEMPTS) throw { code: 'attempt_limit' }
    const sender = env.GMAIL_USER || env.EMAIL_FROM
    if (!sender || !env.GMAIL_APP_PASSWORD || !row.notification_email || !row.notification_domain) throw { code: 'configuration_missing' }
    const origin = new URL(env.CMS_ORIGIN || env.NEXT_PUBLIC_SITE_URL)
    if (origin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(origin.hostname)) throw { code: 'configuration_missing' }
    const href = new URL('/admin/collections/contact-submissions/' + id, origin).href
    const domain = row.notification_domain.replace(/[^a-z0-9.-]/gi, '')
    const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
    // The email names no client and holds no enquiry text: details stay behind the CMS sign-in.
    const messageId = await sendViaGmail({ user: sender, appPassword: env.GMAIL_APP_PASSWORD }, {
      fromName: 'Jurion & Partners', to: row.notification_email,
      subject: `Yêu cầu tư vấn mới từ ${domain} (mã ${id})`,
      text: `Website ${domain} vừa nhận một yêu cầu tư vấn mới, mã ${id}.
Yêu cầu đã được lưu trong CMS của website. Thông tin khách hàng chỉ xem được sau khi đăng nhập:
${href}

New enquiry on ${domain}, reference ${id}. Sign in to the CMS to read it.`,
      html: `<p>Website <strong>${escape(domain)}</strong> vừa nhận một yêu cầu tư vấn mới, mã <strong>${id}</strong>.</p><p>Yêu cầu đã được lưu trong CMS của website. Thông tin khách hàng chỉ xem được sau khi đăng nhập.</p><p><a href="${escape(href)}">Mở yêu cầu trong CMS</a></p><p style="color:#666">New enquiry on ${escape(domain)}, reference ${id}. Sign in to the CMS to read it.</p>`,
    })
    await env.D1.prepare(`UPDATE contact_submissions SET notification_status = 'accepted',
      notification_message_id = ?, notification_accepted_at = ?, notification_lease = NULL,
      notification_lease_until = NULL, notification_failure = NULL
      WHERE id = ? AND notification_lease = ?`).bind(messageId, timestamp, id, lease).run()
    console.log(JSON.stringify({ event: 'contact_notification_accepted', id }))
    return 'accepted'
  } catch (error) {
    const candidate = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
    const code = safeCodes.has(candidate) ? candidate : 'transport_error'
    const terminal = permanentCodes.has(code) || row.notification_attempts >= MAX_ATTEMPTS
    const next = new Date(now.getTime() + Math.min(3600000, 60000 * 2 ** (row.notification_attempts - 1))).toISOString()
    await env.D1.prepare(`UPDATE contact_submissions SET notification_status = ?, notification_due_at = ?,
      notification_failure = ?, notification_lease = NULL, notification_lease_until = NULL
      WHERE id = ? AND notification_lease = ?`).bind(terminal ? 'failed' : 'retry', next, code, id, lease).run()
    console.error(JSON.stringify({ event: 'contact_notification_failed', id, code, terminal }))
    return terminal ? 'failed' : 'retry'
  }
}

export async function consumeContactNotifications(batch: MessageBatch<ContactJob>, env: DeliveryBindings) {
  for (const message of batch.messages) {
    try {
      await deliverContactNotification(message.body?.id, env)
      // Delivery backoff is durable in D1. Cron repairs missing queue messages.
      message.ack()
    } catch {
      // D1 unavailable: retain the message as well as the durable record.
      message.retry({ delaySeconds: 60 })
      console.error(JSON.stringify({ event: 'contact_notification_storage_unavailable' }))
    }
  }
}
