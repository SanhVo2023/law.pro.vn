/**
 * Canonical Jurion & Partners identity strings.
 *
 * Source of truth: docs/jurion-brand-standard.md (Mr Hien, 24/11/2026), which
 * replaces the 20/11 rebrand brief. Anything user-facing (footer, editorial
 * team, Organization JSON-LD) reads from here rather than hand-writing the
 * address inline. Names, addresses and phone text are verbatim from the
 * standard's two tables (Vietnamese column on vi pages, English on en).
 *
 * Parent-brand rule (Mr Hien, Phase 1 ecosystem Issue 13):
 *   - VN locale content → jurion.com.vn
 *   - EN locale content → jurionpartners.com
 *   - The two parent-brand sites MUST NOT cross-link.
 *
 * Two locations: head office and branch, each with its own Tel and Hotline.
 * The Tổng đài tư vấn pháp luật (0903 419 479), email, website, Zalo OA and
 * WhatsApp are shared and shown once.
 */
import type { Locale } from '@/i18n/routing'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://law.pro.vn'

export type IdentityOffice = {
  label: string
  name: string
  address: string
  /** Street part only, for JSON-LD `streetAddress`. */
  streetAddress: string
  tel: readonly string[]
  hotline: string
}

export const APOLO_IDENTITY = {
  vi: {
    companyName: 'Công ty Luật Jurion & Partners',
    address: '108 Trần Đình Xu, Phường Cầu Ông Lãnh, Thành phố Hồ Chí Minh, Việt Nam',
    email: 'contact@jurion.com.vn',
    parentBrandUrl: 'https://jurion.com.vn',
    parentBrandLabel: 'jurion.com.vn',
    consultPhone: '0903 419 479',
    whatsappPhone: '0979 053 086',
    labels: {
      contact: 'Liên hệ',
      tel: 'Điện thoại',
      hotline: 'Hotline',
      consult: 'Tổng đài tư vấn pháp luật',
      email: 'Email',
      website: 'Website',
      zalo: 'Zalo OA',
      whatsapp: 'WhatsApp',
    },
    offices: [
      {
        label: 'Trụ sở chính',
        name: 'Công ty Luật Jurion & Partners',
        address: '108 Trần Đình Xu, Phường Cầu Ông Lãnh, Thành phố Hồ Chí Minh, Việt Nam',
        streetAddress: '108 Trần Đình Xu, Phường Cầu Ông Lãnh',
        tel: ['(028) 66 701 709', '0908 043 086'],
        hotline: '0979 053 086',
      },
      {
        label: 'Chi nhánh',
        name: 'Chi nhánh Công ty Luật Jurion & Partners',
        address:
          'Tầng 9, Tòa nhà K&M, số 33 Ung Văn Khiêm, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh, Việt Nam',
        streetAddress: 'Tầng 9, Tòa nhà K&M, số 33 Ung Văn Khiêm, Phường Thạnh Mỹ Tây',
        tel: ['(028) 35 059 349', '0908 097 068'],
        hotline: '0903 600 347',
      },
    ] as readonly IdentityOffice[],
  },
  en: {
    companyName: 'Jurion & Partners',
    address: '108 Tran Dinh Xu, Cau Ong Lanh Ward, Ho Chi Minh City, Vietnam',
    email: 'contact@jurionpartners.com',
    parentBrandUrl: 'https://jurionpartners.com',
    parentBrandLabel: 'jurionpartners.com',
    consultPhone: '(+84) 903 419 479',
    whatsappPhone: '(+84) 979 053 086',
    labels: {
      contact: 'Contact',
      tel: 'Tel',
      hotline: 'Hotline',
      consult: 'Legal Consultation Center',
      email: 'Email',
      website: 'Website',
      zalo: 'Zalo OA',
      whatsapp: 'WhatsApp',
    },
    offices: [
      {
        label: 'Head Office',
        name: 'Jurion & Partners',
        address: '108 Tran Dinh Xu, Cau Ong Lanh Ward, Ho Chi Minh City, Vietnam',
        streetAddress: '108 Tran Dinh Xu, Cau Ong Lanh Ward',
        tel: ['(+8428) 66 701 709', '(+84) 908 043 086'],
        hotline: '(+84) 979 053 086',
      },
      {
        label: 'Branch Office',
        name: 'Jurion & Partners Branch',
        address: '9th/F, Tower K&M Building, 33 Ung Van Khiem St., Thanh My Tay Ward, Ho Chi Minh City, Vietnam',
        streetAddress: '9th/F, Tower K&M Building, 33 Ung Van Khiem St., Thanh My Tay Ward',
        tel: ['(+8428) 35 059 349', '(+84) 908 097 068'],
        hotline: '(+84) 903 600 347',
      },
    ] as readonly IdentityOffice[],
  },
} as const

/** Shared links and E.164 numbers (same on both locales). */
export const CONTACT_LINKS = {
  consultTel: '+84903419479',
  zalo: 'https://zalo.me/128393222682996881',
  whatsapp: 'https://wa.me/84979053086',
} as const

/** Editorial team: per-locale name (the CMS `authors.name` field is not localized). */
export const EDITORIAL_TEAM = {
  slug: 'editorial-team',
  email: 'editorial@jurionpartners.com',
  name: { vi: 'Ban biên tập Jurion & Partners', en: 'Jurion & Partners Editorial Team' },
} as const

export function identityFor(locale: Locale): typeof APOLO_IDENTITY.vi | typeof APOLO_IDENTITY.en {
  return locale === 'en' ? APOLO_IDENTITY.en : APOLO_IDENTITY.vi
}

/**
 * An office's phones in the CMS `footer.offices[].phones` format: one
 * labelled line per kind, numbers of the same kind joined by " | ".
 */
export function officePhonesText(office: IdentityOffice, locale: Locale): string {
  const { labels } = identityFor(locale)
  return [`${labels.tel}: ${office.tel.join(' | ')}`, `${labels.hotline}: ${office.hotline}`].join('\n')
}

/**
 * Editorial team author: the per-locale name and the editorial email win over
 * the single CMS value. Mutates and returns the given author object; any
 * other author passes through unchanged.
 */
export function localizeAuthor<T>(author: T, locale: Locale): T {
  if (author && typeof author === 'object' && (author as { slug?: unknown }).slug === EDITORIAL_TEAM.slug) {
    const a = author as { name?: string | null; email?: string | null }
    a.name = EDITORIAL_TEAM.name[locale]
    a.email = EDITORIAL_TEAM.email
  }
  return author
}

/** Same as localizeAuthor, for the populated `author` of an article. */
export function localizeArticleAuthor<T>(article: T, locale: Locale): T {
  if (article && typeof article === 'object') {
    localizeAuthor((article as { author?: unknown }).author, locale)
  }
  return article
}

/** Schema.org Organization fragment for the firm, locale-aware. */
export function organizationSchema(locale: Locale) {
  const id = identityFor(locale)
  const [head, branch] = id.offices
  const locality = locale === 'en' ? 'Ho Chi Minh City' : 'Thành phố Hồ Chí Minh'
  return {
    '@type': 'Organization' as const,
    name: 'Jurion & Partners',
    ...(locale === 'vi' ? { legalName: 'Công ty Luật Jurion & Partners' } : {}),
    url: id.parentBrandUrl,
    logo: `${SITE_URL}/asset/jurion/jurion-logo-transparent.png`,
    email: id.email,
    // The Tổng đài tư vấn pháp luật (shared line), E.164 style.
    telephone: '+84 903 419 479',
    address: {
      '@type': 'PostalAddress' as const,
      streetAddress: head.streetAddress,
      addressLocality: locality,
      addressCountry: 'VN',
    },
    department: [
      {
        '@type': 'LegalService' as const,
        name: branch.name,
        address: {
          '@type': 'PostalAddress' as const,
          streetAddress: branch.streetAddress,
          addressLocality: locality,
          addressCountry: 'VN',
        },
        telephone: '+84 28 3505 9349',
      },
    ],
  }
}
