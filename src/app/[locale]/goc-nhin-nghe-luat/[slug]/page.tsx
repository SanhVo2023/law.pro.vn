import { setRequestLocale } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { notFound, permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import { getPathname } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { getArticleBySlug } from '@/lib/queries'
import ArticleDetail from '@/components/article/ArticleDetail'
import { articleMetadata } from '@/lib/seo'

type Params = { locale: string; slug: string }

// Read current publication status; withdrawal must not depend on cache delivery.
export const dynamic = 'force-dynamic'
export const dynamicParams = true



export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, slug } = await params
  if (!hasLocale(routing.locales, locale)) return {}
  const doc = await getArticleBySlug(slug, locale as Locale, 'goc-nhin-nghe-luat')
  if (!doc) return {}
  return articleMetadata(
    doc as never,
    locale as Locale,
    '/goc-nhin-nghe-luat',
    '/professional-perspective',
    doc.slug,
    'professional-perspective',
  )
}

export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  const { locale, slug } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  const doc = await getArticleBySlug(slug, locale as Locale, 'goc-nhin-nghe-luat')
  if (!doc) notFound()
  if (doc.slug !== slug) permanentRedirect(getPathname({ locale: locale as Locale, href: { pathname: '/goc-nhin-nghe-luat/[slug]', params: { slug: doc.slug } } }))
  return <ArticleDetail doc={doc as never} locale={locale as Locale} hubPathname="/goc-nhin-nghe-luat" articlePathname="/goc-nhin-nghe-luat/[slug]" />
}
