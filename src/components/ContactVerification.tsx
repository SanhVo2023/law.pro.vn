'use client'

import { useEffect, useRef, useState } from 'react'

type Turnstile = {
  render(element: HTMLElement, options: {
    sitekey: string; action: string; language: string; size: 'flexible' | 'compact';
    'response-field': false; callback(token: string): void;
    'error-callback'(): void; 'expired-callback'(): void; 'timeout-callback'(): void;
  }): string
  remove(id: string): void
}
declare global { interface Window { turnstile?: Turnstile } }

let loading: Promise<Turnstile> | undefined
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (loading) return loading
  loading = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => { clearTimeout(timer); script.remove(); reject(new Error('Verification unavailable')) }
    const timer = setTimeout(fail, 15000)
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => {
      if (!window.turnstile) return fail()
      clearTimeout(timer)
      resolve(window.turnstile)
    }
    script.onerror = fail
    document.head.appendChild(script)
  }).catch(error => { loading = undefined; throw error })
  return loading
}

/** One request identity survives failed submissions; each retry gets a fresh challenge. */
export function ContactVerification({ siteKey, enabled, locale = 'vi', resetKey, onVerified }: {
  siteKey?: string | null
  enabled?: boolean
  locale?: 'vi' | 'en'
  resetKey?: unknown
  onVerified(ready: boolean): void
}) {
  const container = useRef<HTMLDivElement>(null)
  const identity = useRef('')
  const [requestId, setRequestId] = useState('')
  const [token, setToken] = useState('')
  const [phase, setPhase] = useState<'checking' | 'ready' | 'error'>('checking')
  const [retry, setRetry] = useState(0)
  const en = locale === 'en'
  const available = !!enabled && !!siteKey

  useEffect(() => {
    let cancelled = false
    let widget: string | undefined
    let api: Turnstile | undefined
    let observer: ResizeObserver | undefined
    onVerified(false)
    if (!available || !container.current) return
    const update = (value: string, next: typeof phase) => {
      if (cancelled) return
      setToken(value)
      setPhase(next)
      onVerified(!!value)
    }
    void loadTurnstile().then(loaded => {
      if (cancelled || !container.current) return
      api = loaded
      identity.current ||= crypto.randomUUID()
      setRequestId(identity.current)
      let size: 'compact' | 'flexible' | undefined
      const render = () => {
        if (cancelled || !container.current || !api) return
        const next = container.current.clientWidth < 300 ? 'compact' : 'flexible'
        if (next === size) return
        size = next
        if (widget !== undefined) api.remove(widget)
        update('', 'checking')
        widget = api.render(container.current, {
          sitekey: siteKey!, action: 'contact', language: locale, size,
          'response-field': false,
          callback: value => update(value, 'ready'),
          'error-callback': () => update('', 'error'),
          'expired-callback': () => update('', 'error'),
          'timeout-callback': () => update('', 'error'),
        })
      }
      render()
      observer = new ResizeObserver(render)
      observer.observe(container.current)
    }).catch(() => update('', 'error'))
    return () => { cancelled = true; observer?.disconnect(); if (widget !== undefined) api?.remove(widget) }
  }, [available, siteKey, locale, resetKey, retry, onVerified])

  return <div className="contact-verification" style={{ gridColumn: '1 / -1', minWidth: 0, maxWidth: '100%' }}>
    <input type="hidden" name="requestId" value={requestId} />
    <input type="hidden" name="token" value={available ? token : ''} />
    {available ? <>
      <div ref={container} style={{ maxWidth: '100%', overflow: 'hidden' }} />
      <p role="status" aria-live="polite" style={{ fontSize: '0.875rem', margin: '8px 0' }}>
        {phase === 'ready'
          ? (en ? 'Verification complete.' : 'Đã xác minh.')
          : phase === 'error'
            ? (en ? 'Verification could not finish. Try again or call us.' : 'Chưa xác minh được. Bạn có thể thử lại hoặc gọi trực tiếp.')
            : (en ? 'Please complete the verification before sending.' : 'Vui lòng hoàn tất xác minh trước khi gửi.')}
      </p>
      {phase === 'error' && <button type="button" onClick={() => { setToken(''); setPhase('checking'); onVerified(false); setRetry(value => value + 1) }}>
        {en ? 'Try verification again' : 'Thử xác minh lại'}
      </button>}
      <noscript>{en ? 'Enable JavaScript to send this form, or call the number on this page.' : 'Bật JavaScript để gửi biểu mẫu, hoặc gọi số điện thoại trên trang.'}</noscript>
    </> : <p role="status" style={{ fontSize: '0.875rem' }}>
      {en ? 'Online enquiries are temporarily unavailable. Please call the number on this page.' : 'Biểu mẫu tạm thời chưa sẵn sàng. Vui lòng gọi số điện thoại trên trang.'}
    </p>}
  </div>
}
