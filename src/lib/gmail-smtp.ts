/**
 * Minimal SMTP client for Gmail (smtp.gmail.com:465, implicit TLS, AUTH PLAIN with an
 * App Password). Runs only in the Worker's queue consumer (custom-worker.ts), where
 * `cloudflare:sockets` is available; never import it from Next.js route code.
 *
 * Error codes are coarse on purpose: the outbox stores them, never server text.
 * - E_SMTP_AUTH: Gmail refused the user/App Password (permanent until the secret is fixed).
 * - E_SMTP_REJECTED: a 5xx reply to the envelope or message (permanent).
 * - E_SMTP_TEMPORARY: a 4xx reply (Gmail rate limit or transient fault; retry later).
 * - transport_error: connection, TLS or timeout failure (retry later).
 */
import { connect } from 'cloudflare:sockets'

export class SmtpError extends Error {
  constructor(public code: 'E_SMTP_AUTH' | 'E_SMTP_REJECTED' | 'E_SMTP_TEMPORARY' | 'transport_error', message: string) {
    super(message)
  }
}

export interface GmailCredentials { user: string; appPassword: string }
export interface GmailMessage { fromName: string; to: string; subject: string; text: string; html: string }

const HOST = 'smtp.gmail.com'
const PORT = 465
const REPLY_TIMEOUT_MS = 20_000

const encoder = new TextEncoder()

function base64(text: string) {
  const bytes = encoder.encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
const wrap76 = (b64: string) => b64.replace(/.{1,76}/g, (line) => line + '\r\n')
const encodedWord = (text: string) => (/^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${base64(text)}?=`)
const safeAddress = (address: string) => {
  if (!/^[^\s<>@"]+@[^\s<>@"]+$/.test(address)) throw new SmtpError('E_SMTP_REJECTED', 'invalid address')
  return address
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SmtpError('transport_error', 'timeout')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

class Session {
  private buffer = ''
  private decoder = new TextDecoder()
  constructor(
    private reader: ReadableStreamDefaultReader<Uint8Array>,
    private writer: WritableStreamDefaultWriter<Uint8Array>,
  ) {}

  private async line(): Promise<string> {
    for (;;) {
      const end = this.buffer.indexOf('\r\n')
      if (end >= 0) {
        const line = this.buffer.slice(0, end)
        this.buffer = this.buffer.slice(end + 2)
        return line
      }
      const { value, done } = await this.reader.read()
      if (done) throw new SmtpError('transport_error', 'connection closed')
      this.buffer += this.decoder.decode(value, { stream: true })
    }
  }

  /** Reads one (possibly multi-line) reply and returns its status code and text. */
  async reply(): Promise<{ code: number; text: string }> {
    const lines: string[] = []
    for (;;) {
      const line = await withTimeout(this.line(), REPLY_TIMEOUT_MS)
      lines.push(line)
      if (!/^\d{3}-/.test(line)) break
    }
    const last = lines[lines.length - 1]
    const code = Number(last.slice(0, 3))
    if (!Number.isInteger(code)) throw new SmtpError('transport_error', 'malformed reply')
    return { code, text: lines.join('\n') }
  }

  async send(command: string) {
    await this.writer.write(encoder.encode(command + '\r\n'))
  }

  /** Sends a command and requires one of the expected codes; maps failures to SmtpError. */
  async expect(command: string | null, accepted: number[], failure: 'E_SMTP_AUTH' | 'E_SMTP_REJECTED') {
    if (command !== null) await this.send(command)
    const { code, text } = await this.reply()
    if (accepted.includes(code)) return text
    if (code >= 400 && code < 500) throw new SmtpError('E_SMTP_TEMPORARY', `smtp ${code}`)
    throw new SmtpError(failure, `smtp ${code}`)
  }
}

/** Sends one message through Gmail and returns Gmail's acceptance line (used as the message reference). */
export async function sendViaGmail(credentials: GmailCredentials, message: GmailMessage): Promise<string> {
  const user = safeAddress(credentials.user)
  const to = safeAddress(message.to)
  const socket = connect({ hostname: HOST, port: PORT }, { secureTransport: 'on', allowHalfOpen: false })
  const session = new Session(socket.readable.getReader(), socket.writable.getWriter())
  try {
    await withTimeout(socket.opened, REPLY_TIMEOUT_MS).catch(() => {
      throw new SmtpError('transport_error', 'connect failed')
    })
    await session.expect(null, [220], 'E_SMTP_REJECTED')
    await session.expect('EHLO jurion-partners.workers', [250], 'E_SMTP_REJECTED')
    await session.expect(`AUTH PLAIN ${base64(`\u0000${user}\u0000${credentials.appPassword}`)}`, [235], 'E_SMTP_AUTH')
    await session.expect(`MAIL FROM:<${user}>`, [250], 'E_SMTP_REJECTED')
    await session.expect(`RCPT TO:<${to}>`, [250, 251], 'E_SMTP_REJECTED')
    await session.expect('DATA', [354], 'E_SMTP_REJECTED')

    const boundary = 'jp-' + crypto.randomUUID()
    const domain = user.split('@')[1]
    const headers = [
      `From: ${encodedWord(message.fromName)} <${user}>`,
      `To: <${to}>`,
      `Subject: ${encodedWord(message.subject)}`,
      `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
      `Message-ID: <${crypto.randomUUID()}@${domain}>`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ]
    const body = [
      `--${boundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrap76(base64(message.text)),
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrap76(base64(message.html)),
      `--${boundary}--`,
    ]
    // Base64 bodies and ASCII headers never start a line with "."; dot-stuff anyway.
    const data = [...headers, '', ...body].join('\r\n').replace(/\r\n\./g, '\r\n..')
    await session.send(data + '\r\n.')
    const accepted = await session.expect(null, [250], 'E_SMTP_REJECTED')
    await session.send('QUIT').catch(() => {})
    return accepted.slice(0, 160)
  } catch (error) {
    if (error instanceof SmtpError) throw error
    throw new SmtpError('transport_error', 'socket error')
  } finally {
    socket.close().catch(() => {})
  }
}
