import { setRequestLocale } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { notFound } from 'next/navigation'
import { routing, type Locale } from '@/i18n/routing'
import HubPage from '@/components/hub/HubPage'
import { sectionByKey } from '@/lib/sections'
import { hubMetadata } from '@/lib/seo'

const SECTION_KEY = 'evidence-assessment'

// Read current publication status; withdrawal must not depend on cache delivery.
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) return {}
  return hubMetadata(SECTION_KEY, locale as Locale)
}

export default async function EvidenceAssessmentHub({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  const section = sectionByKey(SECTION_KEY)!

  return (
    <HubPage
      locale={locale as Locale}
      navKey="evidenceAssessment"
      hubVi={section.hub.vi}
      hubEn={section.hub.en}
      categorySlug="danh-gia-chung-cu"
      sectionKey={SECTION_KEY}
      articlePathname="/danh-gia-chung-cu/[slug]"
      description={section.description}
    />
  )
}
