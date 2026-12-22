// Contact page. The July site had no contact page; the form went live on
// 30/11/2026 (November). This keeps the November wording, settings check and
// /api/contact flow, laid out with the July page pattern (authors-page header,
// 12-column body, footer-style office cards).
import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import JsonLd from '@/components/seo/JsonLd'
import ContactForm from '@/components/contact/ContactForm'
import { publicContactSettings } from '@/lib/contact-settings'
import { CONTACT_LINKS, identityFor, organizationSchema } from '@/lib/identity'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://law.pro.vn'

// The enquiry settings are read per request: switching the form on or off in
// the CMS takes effect without a rebuild.
export const dynamic = 'force-dynamic'

const COPY = {
  vi: {
    title: 'Liên hệ',
    kicker: 'Liên hệ',
    heading: 'Gửi yêu cầu tư vấn',
    description:
      'Gửi yêu cầu tư vấn tới Công ty Luật Jurion & Partners qua biểu mẫu của The Jurion Review, hoặc gọi Tổng đài tư vấn pháp luật 0903 419 479.',
    standfirst:
      'The Jurion Review là chuyên trang phân tích pháp lý của Công ty Luật Jurion & Partners. Nếu bạn cần luật sư xem xét một vụ việc cụ thể, hãy để lại thông tin bên dưới.',
    formLabel: 'Biểu mẫu yêu cầu tư vấn',
    stepsKicker: 'Sau khi bạn gửi',
    steps: [
      ['Tiếp nhận', 'Yêu cầu được lưu lại và chuyển tới bộ phận tiếp nhận của Jurion & Partners.'],
      ['Xem xét', 'Luật sư xem xét yêu cầu trong giờ làm việc và liên hệ lại với bạn khi phù hợp.'],
      ['Thống nhất', 'Phạm vi hỗ trợ, tài liệu cần cung cấp và chi phí được trao đổi trước khi bắt đầu.'],
    ],
    directKicker: 'Liên hệ trực tiếp',
    officesKicker: 'Văn phòng',
    officesTitle: 'Trụ sở chính và chi nhánh',
    disclaimer:
      'Nội dung trên The Jurion Review chỉ có giá trị tham khảo. Việc gửi yêu cầu chưa làm phát sinh quan hệ giữa luật sư và khách hàng.',
    closedKicker: 'Biểu mẫu trực tuyến',
    closedTitle: 'Biểu mẫu đang tạm dừng.',
    closedBody:
      'Bạn vẫn có thể liên hệ trực tiếp với Jurion & Partners qua tổng đài hoặc email. Hãy nêu ngắn gọn vấn đề của bạn; chúng tôi sẽ phản hồi trong giờ làm việc.',
  },
  en: {
    title: 'Contact',
    kicker: 'Contact',
    heading: 'Send an enquiry',
    description:
      'Send an enquiry to Jurion & Partners through The Jurion Review, or call the Legal Consultation Center on (+84) 903 419 479.',
    standfirst:
      'The Jurion Review is the legal analysis journal of Jurion & Partners. If you would like a lawyer to look at a specific matter, leave your details below.',
    formLabel: 'Enquiry form',
    stepsKicker: 'After you send it',
    steps: [
      ['Received', 'Your enquiry is saved and passed to the Jurion & Partners intake team.'],
      ['Reviewed', 'A lawyer reviews it during business hours and contacts you where appropriate.'],
      ['Agreed', 'Scope, the documents needed and fees are discussed before any work begins.'],
    ],
    directKicker: 'Contact us directly',
    officesKicker: 'Offices',
    officesTitle: 'Head office and branch',
    disclaimer:
      'Content on The Jurion Review is for reference only. Sending an enquiry does not by itself create a lawyer–client relationship.',
    closedKicker: 'Online form',
    closedTitle: 'The online form is paused.',
    closedBody:
      'You can still reach Jurion & Partners directly by phone or email. A short outline of your matter is enough; we reply during business hours.',
  },
} as const

const ROMAN = ['I', 'II', 'III']

// tel: target for a number as identity.ts writes it, in either locale:
// "(028) 66 701 709" and "(+8428) 66 701 709" both give +842866701709.
function telHref(display: string) {
  const digits = display.replace(/\D/g, '')
  return `tel:${digits.startsWith('0') ? `+84${digits.slice(1)}` : `+${digits}`}`
}

function paths(locale: Locale) {
  return {
    self: `/${locale}${locale === 'vi' ? '/lien-he' : '/contact'}`,
    privacy: `/${locale}${locale === 'vi' ? '/chinh-sach-bao-mat' : '/privacy-policy'}`,
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}
  const copy = COPY[locale]
  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: `${SITE_URL}${paths(locale).self}`,
      languages: { vi: `${SITE_URL}/vi/lien-he`, en: `${SITE_URL}/en/contact` },
    },
  }
}

const LINK = 'text-[var(--color-burgundy)] underline decoration-[var(--color-gold)] underline-offset-4 hover:text-[var(--color-ink)]'

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const [tNav, intake] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    publicContactSettings(),
  ])
  const copy = COPY[locale]
  const id = identityFor(locale)
  const { self, privacy } = paths(locale)
  // Enquiries go to the firm address for the page language (brand standard §3, §11).
  const email = id.email
  const phone = { display: id.consultPhone, tel: CONTACT_LINKS.consultTel }
  const open = !!intake.enabled && !!intake.turnstileSiteKey

  const direct = [
    { label: id.labels.consult, value: phone.display, href: `tel:${phone.tel}` },
    { label: id.labels.email, value: email, href: `mailto:${email}` },
  ]

  const lines = (
    <ul className="divide-y divide-[var(--color-line)] border-y border-[var(--color-line)]">
      {direct.map((row) => (
        <li key={row.href}>
          <a href={row.href} className="group flex flex-col gap-1 py-4">
            <span className="eyebrow text-[var(--color-ink-muted)]">{row.label}</span>
            <span className="font-[family-name:var(--font-cormorant)] text-2xl leading-tight text-[var(--color-ink)] group-hover:text-[var(--color-burgundy)] transition-colors">
              {row.value}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      {/* Header: same pattern as the July authors page. */}
      <section className="border-b border-[var(--color-line)]">
        <div className="wrap pt-16 lg:pt-24 pb-14">
          <Link
            href="/"
            className="inline-block font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.28em] text-[var(--color-ink-muted)] hover:text-[var(--color-burgundy)] mb-6"
          >
            ← {tNav('home')}
          </Link>
          <p className="eyebrow text-[var(--color-burgundy)] mb-7">{copy.kicker}</p>
          <h1 className="font-[family-name:var(--font-cormorant)] font-semibold text-5xl md:text-6xl lg:text-7xl leading-[1.02] tracking-tight text-[var(--color-ink)]">
            {copy.heading}
          </h1>
          <p className="mt-7 max-w-3xl deck text-xl md:text-2xl">{copy.standfirst}</p>
          <p className="mt-6 font-[family-name:var(--font-inter)] text-[11px] uppercase tracking-[0.16em] text-[var(--color-ink-muted)] flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span>{id.labels.consult}</span>
            <a href={`tel:${phone.tel}`} className="text-[var(--color-burgundy)] text-[13px] tracking-[0.12em] whitespace-nowrap hover:text-[var(--color-ink)]">
              {phone.display}
            </a>
          </p>
        </div>
      </section>

      <div className="wrap py-16 lg:py-20 grid lg:grid-cols-12 gap-x-12 gap-y-14">
        <section className="lg:col-span-7" aria-label={copy.formLabel}>
          {open ? (
            <ContactForm locale={locale} intake={intake} privacyHref={privacy} email={email} phone={phone} />
          ) : (
            <div className="border-l-4 border-[var(--color-gold)] bg-[var(--color-parchment)] px-6 py-8">
              <p className="eyebrow text-[var(--color-burgundy)]">{copy.closedKicker}</p>
              <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl leading-tight text-[var(--color-ink)]">{copy.closedTitle}</h2>
              <p className="mt-4 mb-6 leading-relaxed text-[var(--color-body)]">{copy.closedBody}</p>
              {lines}
            </div>
          )}
        </section>

        <aside className="lg:col-span-5 lg:border-l lg:border-[var(--color-line)] lg:pl-12 space-y-12" aria-label={copy.stepsKicker}>
          <div>
            <div className="flex items-center gap-4 mb-7">
              <span className="eyebrow">{copy.stepsKicker}</span>
              <span aria-hidden className="h-px flex-1 bg-[var(--color-line)]" />
            </div>
            <ol className="space-y-6">
              {copy.steps.map(([title, body], i) => (
                <li key={title} className="flex gap-5">
                  <span aria-hidden className="w-8 shrink-0 font-[family-name:var(--font-cormorant)] text-2xl leading-none text-[var(--color-gold)]">
                    {ROMAN[i]}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-[family-name:var(--font-cormorant)] text-xl leading-tight text-[var(--color-ink)]">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {open ? (
            <div>
              <div className="flex items-center gap-4 mb-3">
                <span className="eyebrow">{copy.directKicker}</span>
                <span aria-hidden className="h-px flex-1 bg-[var(--color-line)]" />
              </div>
              {lines}
            </div>
          ) : null}

          <p className="font-[family-name:var(--font-inter)] text-[12.5px] leading-relaxed text-[var(--color-ink-muted)]">
            {copy.disclaimer}
          </p>
        </aside>
      </div>

      {/* Head office and branch, each with its own Tel and Hotline (brand
          standard §3). The shared Tổng đài and email appear once, above. */}
      <section className="border-t border-[var(--color-line)] bg-[var(--color-parchment)]" aria-labelledby="ct-offices-title">
        <div className="wrap py-16 lg:py-20">
          <span className="eyebrow text-[var(--color-burgundy)]">{copy.officesKicker}</span>
          <h2 id="ct-offices-title" className="mt-3 mb-10 font-[family-name:var(--font-cormorant)] text-3xl md:text-4xl leading-tight text-[var(--color-ink)]">
            {copy.officesTitle}
          </h2>
          <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
            {id.offices.map((office) => (
              <article key={office.label}>
                <p className="eyebrow text-[var(--color-burgundy)] mb-2.5">{office.label}</p>
                <h3 className="font-[family-name:var(--font-cormorant)] text-2xl leading-tight text-[var(--color-ink)] mb-4">{office.name}</h3>
                <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] mb-4">{office.address}</p>
                <dl className="space-y-2 text-sm">
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    <dt className="eyebrow text-[var(--color-ink-muted)] w-24 shrink-0 whitespace-nowrap pt-[3px]">{id.labels.tel}</dt>
                    <dd className="flex flex-wrap gap-x-4 gap-y-1">
                      {office.tel.map((number) => (
                        <a key={number} href={telHref(number)} className={`${LINK} whitespace-nowrap`}>
                          {number}
                        </a>
                      ))}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    <dt className="eyebrow text-[var(--color-ink-muted)] w-24 shrink-0 whitespace-nowrap pt-[3px]">{id.labels.hotline}</dt>
                    <dd>
                      <a href={telHref(office.hotline)} className={`${LINK} whitespace-nowrap`}>
                        {office.hotline}
                      </a>
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      </section>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: copy.title,
          description: copy.description,
          url: `${SITE_URL}${self}`,
          inLanguage: locale === 'vi' ? 'vi-VN' : 'en-US',
          mainEntity: organizationSchema(locale),
        }}
      />
    </>
  )
}
