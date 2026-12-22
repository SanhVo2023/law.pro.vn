import { getTranslations } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import ArticleCard from './ArticleCard'
import Reveal from '@/components/ui/Reveal'
import { articleImageUrl } from '@/lib/article-images'

type SectionPathname =
  | '/thuc-tien-xet-xu/[slug]'
  | '/chien-luoc-ho-so/[slug]'
  | '/danh-gia-chung-cu/[slug]'
  | '/ky-nang-tranh-tung/[slug]'
  | '/goc-nhin-nghe-luat/[slug]'
  | '/binh-luan-ban-an/[slug]'

type Article = {
  id: number
  slug: string
  title: string
  excerpt?: string | null
  publishedDate?: string | null
  readingTime?: number | null
  author?: { name?: string } | null
  featuredImage?: { url?: string } | null
}

type Props = {
  locale: Locale
  articles: Article[]
  pathname: SectionPathname
  categoryName: string
  categorySlug?: string | null
}

export default async function RelatedRail({ locale, articles, pathname, categoryName, categorySlug }: Props) {
  if (!articles?.length) return null
  const tCommon = await getTranslations({ locale, namespace: 'common' })

  return (
    <section className="wrap mt-24 pt-14 border-t border-[var(--color-line)]">
      <h2 className="font-[family-name:var(--font-cormorant)] text-3xl md:text-4xl mb-10 text-[var(--color-ink)]">
        {tCommon('relatedArticles')}
      </h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
        {articles.map((a, i) => (
          <Reveal key={a.id} delay={(i % 3) * 0.05} className="h-full">
            <ArticleCard
              pathname={pathname}
              slug={a.slug}
              category={categoryName}
              title={a.title}
              excerpt={a.excerpt}
              authorName={a.author?.name}
              publishedDate={a.publishedDate}
              readingTime={a.readingTime}
              imageUrl={articleImageUrl(a, categorySlug)}
              locale={locale}
            />
          </Reveal>
        ))}
      </div>
    </section>
  )
}
