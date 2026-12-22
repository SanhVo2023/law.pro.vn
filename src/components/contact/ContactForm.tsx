'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ContactVerification } from '@/components/ContactVerification'
import type { Locale } from '@/i18n/routing'

/*
 * Enquiry form. The request to /api/contact, the Turnstile verification
 * (ContactVerification), the field rules and the wording are the November
 * (30/11/2026) form unchanged; only the markup is new, drawn with the July
 * site's own tokens (eyebrow labels, Cormorant headings, gold rules,
 * burgundy actions) because the July site had no contact page.
 * - invalid: checked on submit; the reason sits under the field and the first
 *   invalid field takes focus; editing the field clears it.
 * - error: a notice above the button; everything typed is kept and a fresh
 *   verification starts.
 * - saved: the form gives way to a receipt with the reference number.
 */

const subscribe = () => () => {}
const onClient = () => true
const onServer = () => false

const MATTERS = ['civil', 'land', 'family', 'corporate', 'criminal', 'labor', 'other'] as const
type Field = 'name' | 'email' | 'matterType' | 'message'
const ORDER: Field[] = ['name', 'email', 'matterType', 'message']

const COPY = {
  vi: {
    legend: 'Yêu cầu tư vấn',
    intro: 'Các mục có dấu * là bắt buộc. Ở bước này, bạn chỉ cần mô tả ngắn gọn.',
    name: 'Họ và tên',
    email: 'Email',
    phone: 'Số điện thoại',
    optional: 'không bắt buộc',
    matterType: 'Loại vấn đề pháp lý',
    choose: 'Chọn loại vấn đề',
    matters: {
      civil: 'Dân sự',
      land: 'Đất đai',
      family: 'Hôn nhân & Gia đình',
      corporate: 'Doanh nghiệp',
      criminal: 'Hình sự',
      labor: 'Lao động',
      other: 'Khác',
    },
    message: 'Nội dung yêu cầu',
    messageHint: 'Nêu các sự kiện chính, thời hạn cần lưu ý và cách liên lạc thuận tiện cho bạn.',
    invalid: {
      name: 'Vui lòng nhập họ và tên.',
      email: 'Vui lòng nhập địa chỉ email hợp lệ.',
      matterType: 'Vui lòng chọn loại vấn đề pháp lý.',
      message: 'Vui lòng mô tả ngắn gọn vấn đề của bạn.',
    },
    consentBefore: 'Khi gửi yêu cầu, bạn đồng ý để Công ty Luật Jurion & Partners xử lý các thông tin trên theo ',
    consentLink: 'Chính sách bảo mật',
    consentAfter: '.',
    submit: 'Gửi yêu cầu tư vấn',
    submitting: 'Đang gửi yêu cầu…',
    note: 'Lịch hẹn, phạm vi hỗ trợ và chi phí sẽ được trao đổi sau khi tiếp nhận.',
    errors: {
      invalid_input: 'Vui lòng kiểm tra họ tên, email và nội dung rồi gửi lại.',
      verification_failed: 'Vui lòng xác minh lại trước khi gửi.',
      verification_unavailable: 'Dịch vụ xác minh tạm thời gián đoạn. Nội dung bạn nhập vẫn được giữ lại.',
      rate_limited: 'Vui lòng chờ một phút rồi xác minh và gửi lại.',
      request_conflict: 'Yêu cầu trước đã được lưu với nội dung khác. Vui lòng liên hệ trực tiếp để cập nhật.',
      body_too_large: 'Nội dung quá dài. Vui lòng rút gọn rồi gửi lại.',
      json_required: 'Yêu cầu không đúng định dạng. Vui lòng tải lại trang rồi thử lại.',
      fallback: 'Chưa xác nhận được yêu cầu. Nội dung của bạn vẫn được giữ lại; vui lòng thử lại hoặc liên hệ trực tiếp.',
    } as Record<string, string>,
    orCall: 'Liên hệ trực tiếp:',
    savedKicker: 'Đã lưu yêu cầu',
    savedTitle: 'Cảm ơn bạn đã liên hệ.',
    reference: 'Mã tiếp nhận',
    savedBody: 'Bộ phận tiếp nhận sẽ xem xét yêu cầu. Lịch hẹn chưa được xác nhận ở bước này.',
    savedMore: 'Cần bổ sung thông tin? Gửi email kèm mã tiếp nhận',
    savedSubject: 'Bổ sung yêu cầu',
    noscript: 'Biểu mẫu cần JavaScript để gửi. Bạn có thể gọi tổng đài hoặc gửi email tới',
  },
  en: {
    legend: 'Your enquiry',
    intro: 'Fields marked * are required. A short outline is enough at this stage.',
    name: 'Full name',
    email: 'Email',
    phone: 'Phone number',
    optional: 'optional',
    matterType: 'Type of legal matter',
    choose: 'Choose a matter type',
    matters: {
      civil: 'Civil',
      land: 'Land & Real Estate',
      family: 'Marriage & Family',
      corporate: 'Corporate',
      criminal: 'Criminal',
      labor: 'Labour',
      other: 'Other',
    },
    message: 'Your enquiry',
    messageHint: 'Note the key events, any deadline that matters and how you prefer to be contacted.',
    invalid: {
      name: 'Please enter your full name.',
      email: 'Please enter a valid email address.',
      matterType: 'Please choose a type of legal matter.',
      message: 'Please briefly describe your matter.',
    },
    consentBefore: 'By sending this enquiry, you agree that Jurion & Partners may process these details under its ',
    consentLink: 'Privacy Policy',
    consentAfter: '.',
    submit: 'Send enquiry',
    submitting: 'Sending…',
    note: 'Appointment times, scope and fees are discussed after your enquiry is reviewed.',
    errors: {
      invalid_input: 'Check your name, email and message before trying again.',
      verification_failed: 'Complete a fresh verification before sending again.',
      verification_unavailable: 'Verification is temporarily unavailable. Your details are still here.',
      rate_limited: 'Please wait one minute, complete verification and try again.',
      request_conflict: 'Your earlier enquiry was saved with different details. Contact us directly to update it.',
      body_too_large: 'Please send a shorter summary.',
      json_required: 'The request was not in the expected format. Reload the page and try again.',
      fallback: 'Your enquiry could not be confirmed. Your details are still here; try again or contact us directly.',
    } as Record<string, string>,
    orCall: 'Contact us directly:',
    savedKicker: 'Enquiry saved',
    savedTitle: 'Thank you for getting in touch.',
    reference: 'Reference',
    savedBody: 'The team will review your enquiry. An appointment has not yet been confirmed.',
    savedMore: 'Need to add something? Email us with your reference',
    savedSubject: 'Enquiry',
    noscript: 'The form needs JavaScript to send. You can call the Legal Consultation Center or email',
  },
} as const

type Props = {
  locale: Locale
  intake: { enabled?: boolean; turnstileSiteKey?: string | null }
  privacyHref: string
  email: string
  phone: { display: string; tel: string }
}

const empty = { name: '', email: '', phone: '', matterType: '', message: '' }

// July tokens: Inter small-caps labels, Lora inputs on paper, gold focus rule.
const LABEL = 'block font-[family-name:var(--font-inter)] text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-charcoal)] mb-2'
const INPUT =
  'w-full bg-[var(--color-surface)] border border-[var(--color-line)] px-4 py-3 text-base text-[var(--color-ink)] font-[family-name:var(--font-lora)] outline-none transition-colors focus:border-[var(--color-gold)] focus:ring-1 focus:ring-[var(--color-gold)] aria-[invalid=true]:border-[var(--color-burgundy)]'
const LINK = 'text-[var(--color-burgundy)] underline decoration-[var(--color-gold)] underline-offset-4 hover:text-[var(--color-ink)]'

export default function ContactForm({ locale, intake, privacyHref, email, phone }: Props) {
  const copy = COPY[locale === 'en' ? 'en' : 'vi']
  const ready = useSyncExternalStore(subscribe, onClient, onServer)
  const [form, setForm] = useState(empty)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [receipt, setReceipt] = useState<number | null>(null)
  const [verified, setVerified] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const pending = useRef(false)
  const shownAt = useRef(0)
  const notice = useRef<HTMLDivElement>(null)

  // Time the form has been on screen, for the server's quick-send check.
  useEffect(() => {
    shownAt.current = Date.now()
  }, [])

  useEffect(() => {
    if (error || receipt) notice.current?.focus({ preventScroll: true })
    if (receipt) notice.current?.scrollIntoView({ behavior: 'instant', block: 'center' })
  }, [error, receipt])

  const onChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
    setFieldErrors((previous) => {
      if (!previous[name as Field]) return previous
      const next = { ...previous }
      delete next[name as Field]
      return next
    })
    if (error) setError('')
  }

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!ready || !verified || pending.current) return
    const target = event.currentTarget
    const fields = new FormData(target)
    setError('')

    const invalid: Partial<Record<Field, string>> = {}
    if (!form.name.trim()) invalid.name = copy.invalid.name
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) invalid.email = copy.invalid.email
    if (!form.matterType) invalid.matterType = copy.invalid.matterType
    if (!form.message.trim()) invalid.message = copy.invalid.message
    setFieldErrors(invalid)
    const first = ORDER.find((field) => invalid[field])
    if (first) {
      requestAnimationFrame(() => {
        const element = target.elements.namedItem(first)
        if (element instanceof HTMLElement) {
          element.focus({ preventScroll: true })
          element.closest('[data-contact-field]')?.scrollIntoView({ behavior: 'instant', block: 'center' })
        }
      })
      return
    }

    pending.current = true
    setSending(true)
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          matterType: form.matterType,
          message: form.message.trim(),
          language: locale === 'en' ? 'en' : 'vi',
          requestId: fields.get('requestId'),
          token: fields.get('token'),
          company: fields.get('company'),
          elapsedMs: Date.now() - shownAt.current,
        }),
      })
      const body: unknown = await response.json().catch(() => null)
      const result = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
      if (response.ok && result?.success === true && typeof result.id === 'number' && Number.isInteger(result.id) && result.id > 0) {
        setReceipt(result.id)
        setForm(empty)
        return
      }
      const code = typeof result?.code === 'string' ? result.code
        : response.status === 429 ? 'rate_limited' : response.status === 409 ? 'request_conflict' : 'fallback'
      throw new Error(code)
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      setError(copy.errors[code] ?? copy.errors.fallback)
      setVerified(false)
      setAttempt((value) => value + 1)
    } finally {
      pending.current = false
      setSending(false)
    }
  }

  if (receipt) {
    return (
      <div ref={notice} tabIndex={-1} role="status" className="border-l-4 border-[var(--color-gold)] bg-[var(--color-parchment)] px-6 py-8 outline-none">
        <p className="eyebrow text-[var(--color-burgundy)]">{copy.savedKicker}</p>
        <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl leading-tight text-[var(--color-ink)]">{copy.savedTitle}</h2>
        <p className="mt-5 flex items-baseline gap-4">
          <span className="eyebrow text-[var(--color-ink-muted)]">{copy.reference}</span>
          <span className="font-[family-name:var(--font-cormorant)] text-4xl text-[var(--color-burgundy)]">{receipt}</span>
        </p>
        <p className="mt-4 leading-relaxed text-[var(--color-body)]">{copy.savedBody}</p>
        <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
          {copy.savedMore}:{' '}
          <a className={LINK} href={`mailto:${email}?subject=${encodeURIComponent(`${copy.savedSubject} ${receipt}`)}`}>
            {email}
          </a>
        </p>
      </div>
    )
  }

  const describe = (field: Field, extra?: string) =>
    [extra, fieldErrors[field] ? `ct-${field}-error` : undefined].filter(Boolean).join(' ') || undefined
  const fieldError = (field: Field) =>
    fieldErrors[field] ? (
      <p id={`ct-${field}-error`} className="mt-2 text-sm text-[var(--color-burgundy)]">{fieldErrors[field]}</p>
    ) : null
  const req = <span className="text-[var(--color-burgundy)]" aria-hidden>*</span>

  return (
    <>
      <noscript>
        <style>{'#ct-form { display: none; }'}</style>
        <p className="leading-relaxed">
          {copy.noscript}{' '}
          <a className={LINK} href={`mailto:${email}`}>{email}</a>.
        </p>
      </noscript>
      <form id="ct-form" method="post" action="/api/contact" noValidate onSubmit={onSubmit} aria-busy={sending}>
        <p className="font-[family-name:var(--font-inter)] text-[12.5px] text-[var(--color-ink-muted)] mb-8">{copy.intro}</p>
        <fieldset className="border-0 p-0 m-0 min-w-0 disabled:opacity-60" disabled={!ready || sending}>
          <legend className="sr-only">{copy.legend}</legend>

          {/* Left empty by people; filled in by form robots. */}
          <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
            <label htmlFor="ct-company">Company</label>
            <input id="ct-company" name="company" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>

          <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
            <div data-contact-field>
              <label htmlFor="ct-name" className={LABEL}>
                {copy.name} {req}
              </label>
              <input id="ct-name" name="name" type="text" className={INPUT} autoComplete="name" maxLength={200} required
                value={form.name} onChange={onChange} aria-invalid={fieldErrors.name ? true : undefined} aria-describedby={describe('name')} />
              {fieldError('name')}
            </div>

            <div data-contact-field>
              <label htmlFor="ct-email" className={LABEL}>
                {copy.email} {req}
              </label>
              <input id="ct-email" name="email" type="email" inputMode="email" className={INPUT} autoComplete="email" maxLength={200} required
                spellCheck={false} value={form.email} onChange={onChange} aria-invalid={fieldErrors.email ? true : undefined} aria-describedby={describe('email')} />
              {fieldError('email')}
            </div>

            <div>
              <label htmlFor="ct-phone" className={LABEL}>
                {copy.phone} <span className="normal-case tracking-normal font-normal text-[var(--color-ink-muted)]">({copy.optional})</span>
              </label>
              <input id="ct-phone" name="phone" type="tel" inputMode="tel" className={INPUT} autoComplete="tel" maxLength={40}
                value={form.phone} onChange={onChange} />
            </div>

            <div data-contact-field>
              <label htmlFor="ct-matterType" className={LABEL}>
                {copy.matterType} {req}
              </label>
              <select id="ct-matterType" name="matterType" className={INPUT} required value={form.matterType} onChange={onChange}
                aria-invalid={fieldErrors.matterType ? true : undefined} aria-describedby={describe('matterType')}>
                <option value="">{copy.choose}</option>
                {MATTERS.map((matter) => (
                  <option key={matter} value={matter}>{copy.matters[matter]}</option>
                ))}
              </select>
              {fieldError('matterType')}
            </div>

            <div className="sm:col-span-2" data-contact-field>
              <label htmlFor="ct-message" className={LABEL}>
                {copy.message} {req}
              </label>
              <p id="ct-message-hint" className="-mt-1 mb-3 text-sm text-[var(--color-ink-muted)]">{copy.messageHint}</p>
              <textarea id="ct-message" name="message" className={`${INPUT} resize-y`} rows={7} maxLength={5000} required
                value={form.message} onChange={onChange} aria-invalid={fieldErrors.message ? true : undefined}
                aria-describedby={describe('message', 'ct-message-hint')} />
              {fieldError('message')}
            </div>
          </div>

          <p className="mt-7 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {copy.consentBefore}
            {/* New tab: leaving would discard what has been typed. */}
            <a className={LINK} href={privacyHref} target="_blank" rel="noopener">{copy.consentLink}</a>
            {copy.consentAfter}
          </p>

          <div className="mt-6">
            <ContactVerification enabled={intake.enabled} siteKey={intake.turnstileSiteKey}
              locale={locale === 'en' ? 'en' : 'vi'} resetKey={attempt} onVerified={setVerified} />
          </div>

          {error ? (
            <div ref={notice} tabIndex={-1} role="alert" className="mt-6 border-l-4 border-[var(--color-burgundy)] bg-[var(--color-burgundy-light)] px-5 py-4 text-sm leading-relaxed text-[var(--color-ink)] outline-none">
              <p>{error}</p>
              <p className="mt-2">
                {copy.orCall}{' '}
                <a className={LINK} href={`tel:${phone.tel}`}>{phone.display}</a>
                <span aria-hidden className="mx-2 text-[var(--color-gold)]">/</span>
                <a className={LINK} href={`mailto:${email}`}>{email}</a>
              </p>
            </div>
          ) : null}

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <button type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-3 whitespace-nowrap bg-[var(--color-burgundy)] px-7 py-3.5 font-[family-name:var(--font-inter)] text-[12px] uppercase tracking-[0.16em] text-[var(--color-parchment)] transition-colors hover:bg-[var(--color-burgundy-dark)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!ready || sending || !verified}>
              {sending ? copy.submitting : (<>{copy.submit} <span aria-hidden>→</span></>)}
            </button>
            <p className="font-[family-name:var(--font-inter)] text-[12px] text-[var(--color-ink-muted)]">{copy.note}</p>
          </div>
        </fieldset>
      </form>
    </>
  )
}
