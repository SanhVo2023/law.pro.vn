import type { CollectionConfig, EmailAdapter, PayloadRequest } from 'payload'

/** Shared source: shared-assets/cms-kit/cms-email.ts. Keep application copies identical. */
export class CMSEmailError extends Error {
  constructor() { super('CMS email delivery is unavailable. Please try again later.') }
}

const addressPattern = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/
function address(value: unknown): string {
  if (typeof value !== 'string' || value.length > 254 || !addressPattern.test(value)) throw new CMSEmailError()
  return value
}
function recipient(value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length !== 1) throw new CMSEmailError()
    return recipient(value[0])
  }
  if (value && typeof value === 'object' && 'address' in value) return address(value.address)
  return address(value)
}
function boundedText(value: unknown, limit: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new CMSEmailError()
  return value
}
const escapeHTML = (value: string) => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]!)

/** Our authentication template uses a small, controlled HTML vocabulary. */
export function emailPlainText(html: string): string {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, entity: string) => ({
      amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'",
    })[entity]!)
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n/g, '\n\n').trim()
}

/**
 * Authentication mail only: one recipient, configured sender, no attachments.
 * No SMTP, console transport, provider error details, or message-body logging.
 */
export function cloudflareCMSEmail(options: {
  binding?: Pick<SendEmail, 'send'>; from?: string; name: string
}): EmailAdapter<{ messageId: string }> {
  return () => ({
    name: 'cloudflare-cms',
    defaultFromAddress: options.from || '',
    defaultFromName: options.name,
    sendEmail: async message => {
      const from = address(options.from)
      const name = boundedText(options.name, 160)
      const subject = boundedText(message.subject, 200)
      if (/[\r\n]/.test(name + subject) || !options.binding) throw new CMSEmailError()
      const allowed = new Set(['from', 'to', 'subject', 'html', 'text'])
      if (Object.entries(message).some(([key, value]) => value != null && !allowed.has(key))) throw new CMSEmailError()
      const to = recipient(message.to)
      const html = message.html == null ? undefined : boundedText(message.html, 65536)
      const text = boundedText(message.text ?? (html ? emailPlainText(html) : undefined), 32768)
      try {
        const response = await options.binding.send({ from: { email: from, name }, to, subject, text, ...(html ? { html } : {}) })
        if (!response || typeof response.messageId !== 'string' || !response.messageId.trim()) throw new CMSEmailError()
        return { messageId: response.messageId }
      } catch {
        // Provider errors may contain the recipient or secret reset URL.
        throw new CMSEmailError()
      }
    },
  })
}

export function cmsResetURL(req: PayloadRequest | undefined, token: string | undefined): string {
  if (!req || !token || !/^[a-f0-9]{40}$/.test(token)) throw new CMSEmailError()
  let origin: URL
  try { origin = new URL(req.payload.config.serverURL) } catch { throw new CMSEmailError() }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  if ((origin.protocol !== 'https:' && !(local && origin.protocol === 'http:'))
    || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new CMSEmailError()
  const admin = req.payload.config.routes.admin
  const reset = req.payload.config.admin.routes.reset
  if (!admin.startsWith('/') || !reset.startsWith('/')) throw new CMSEmailError()
  const url = new URL(admin + reset + '/' + token, origin)
  if (url.origin !== origin.origin) throw new CMSEmailError()
  return url.href
}

type Auth = NonNullable<Exclude<CollectionConfig['auth'], boolean>>
export function cmsForgotPassword(name: string): NonNullable<Auth['forgotPassword']> {
  return {
    expiration: 30 * 60 * 1000,
    minRequestInterval: 60 * 1000,
    generateEmailSubject: () => 'Reset your ' + name + ' password',
    generateEmailHTML: args => {
      const url = escapeHTML(cmsResetURL(args?.req, args?.token))
      return '<!doctype html><html lang="en"><body style="margin:0;background:#f6f4ee;color:#17323e;font-family:Arial,sans-serif">' +
        '<main style="max-width:560px;margin:32px auto;padding:32px;background:#fff;border-top:4px solid #b28b45">' +
        '<p style="font-size:14px">' + escapeHTML(name) + '</p><h1 style="font-size:26px">Reset your password</h1>' +
        '<p>A password reset was requested for your CMS account. This link expires in 30 minutes and can be used once.</p>' +
        '<p><a style="display:inline-block;padding:14px 20px;background:#17323e;color:#fff" href="' + url + '">Choose a new password</a></p>' +
        '<p>Or copy this address into your browser:</p><p style="overflow-wrap:anywhere">' + url + '</p>' +
        '<p>If you did not request this change, ignore this message. Your password has not changed.</p>' +
        '<p lang="vi">Liên kết đặt lại mật khẩu có hiệu lực trong 30 phút và chỉ dùng một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>' +
        '</main></body></html>'
    },
  }
}
