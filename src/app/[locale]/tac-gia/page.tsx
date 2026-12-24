import Image from 'next/image'
import { setRequestLocale, getTranslations } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { routing, type Locale } from '@/i18n/routing'
import { listAuthors } from '@/lib/queries'
import AuthorBadge from '@/components/article/AuthorBadge'
import JsonLd from '@/components/seo/JsonLd'
import { EDITORIAL_TEAM } from '@/lib/identity'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://law.pro.vn'

// Read the CMS per request (the Worker has no database at build time).
export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}
  const t = await getTranslations({ locale, namespace: 'nav' })
  const path = locale === 'vi' ? '/tac-gia' : '/authors'
  return {
    title: t('authors'),
    // QA-LPRO-088: page-specific description instead of inheriting the
    // homepage meta description.
    description:
      locale === 'vi'
        ? 'Tác giả của The Jurion Review: các luật sư và nhân sự chuyên môn pháp lý của Công ty Luật Jurion & Partners, cùng các cộng tác viên chuyên môn khi phù hợp.'
        : 'Authors of The Jurion Review: lawyers and legal professionals of Jurion & Partners, together with specialist contributors where appropriate.',
    alternates: {
      canonical: `${SITE_URL}/${locale}${path}`,
      languages: { vi: `${SITE_URL}/vi/tac-gia`, en: `${SITE_URL}/en/authors` },
    },
  }
}

export default async function AuthorsIndex({
  params,
}: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const tNav = await getTranslations({ locale, namespace: 'nav' })
  const authors = await listAuthors(locale as Locale)

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: tNav('authors'),
          url: `${SITE_URL}/${locale}${locale === 'vi' ? '/tac-gia' : '/authors'}`,
          inLanguage: locale === 'vi' ? 'vi-VN' : 'en-US',
        }}
      />

      <section className="border-b border-[var(--color-line)]">
        <div className="wrap pt-16 lg:pt-24 pb-14">
          <p className="eyebrow text-[var(--color-burgundy)] mb-7">
            {locale === 'vi' ? 'Ban biên tập' : 'Editorial team'}
          </p>
          <h1 className="font-[family-name:var(--font-cormorant)] font-semibold text-5xl md:text-6xl lg:text-7xl leading-[1.02] tracking-tight text-[var(--color-ink)]">
            {tNav('authors')}
          </h1>
          <p className="mt-7 max-w-3xl deck text-xl md:text-2xl">
            {locale === 'vi'
              ? 'Tác giả của The Jurion Review gồm các luật sư và nhân sự chuyên môn pháp lý của Công ty Luật Jurion & Partners, cùng các cộng tác viên chuyên môn khi phù hợp.'
              : 'The authors of The Jurion Review are lawyers and legal professionals of Jurion & Partners, together with specialist contributors where appropriate.'}
          </p>
          {/* Editorial team email, per the 22/11/2026 brief (R55). */}
          <p className="mt-4 font-[family-name:var(--font-inter)] text-sm text-[var(--color-ink-muted)]">
            {locale === 'vi' ? 'Email Ban biên tập' : 'Editorial team email'}:{' '}
            <a href={`mailto:${EDITORIAL_TEAM.email}`} className="editorial-link hover:text-[var(--color-burgundy)]">
              {EDITORIAL_TEAM.email}
            </a>
          </p>
          <div className="mt-10 relative w-full aspect-[21/9] max-h-[320px] overflow-hidden bg-[var(--color-rule)] ring-1 ring-[var(--color-line)]">
            <Image
              src="/decor/authors-hero.webp"
              alt=""
              fill
              sizes="(min-width:1024px) 1120px, 100vw"
              priority
              className="object-cover"
            />
            <span aria-hidden className="absolute inset-0 ring-1 ring-inset ring-[var(--color-gold)]/15" />
          </div>
        </div>
      </section>

      <section className="wrap py-16">
        {/* Two cards on a screen-2xl page look isolated; cap the grid to a
            comfortable max-width so the cards feel like a designed page. */}
        <div className="grid sm:grid-cols-2 gap-x-12 gap-y-10 max-w-5xl">
          {authors.map((a) => {
            const photo = typeof a.photo === 'object' ? a.photo : null
            return (
              <AuthorBadge
                key={a.id}
                variant="card"
                name={a.name}
                slug={a.slug}
                title={a.title}
                photoUrl={photo?.url || null}
              />
            )
          })}
        </div>
      </section>
    </>
  )
}
