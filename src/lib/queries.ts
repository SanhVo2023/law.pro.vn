import { getPayloadClient } from './payload'
import type { Locale } from '@/i18n/routing'
import type { Article, Category } from '@/payload-types'
import type { Where } from 'payload'
import { localizeAuthor, localizeArticleAuthor } from './identity'

const publicRead = { overrideAccess: false, draft: false }
export const ARTICLE_PAGE_SIZE = 12
export type ArchiveSearch = { page?: string | string[] }
export function archivePage(value?: string | string[]) {
  const raw = Array.isArray(value) ? value[0] : value
  return raw && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) && Number(raw) > 0 ? Number(raw) : 1
}

async function articleArchive(where: Where, locale: Locale, limit: number, requestedPage: number) {
  const payload = await getPayloadClient()
  // Count first: D1 can report zero totals for an out-of-range page.
  const { totalDocs } = await payload.count({ collection: 'articles', ...publicRead, where, locale })
  const totalPages = Math.max(1, Math.ceil(totalDocs / limit))
  const page = Math.min(Math.max(1, requestedPage), totalPages)
  const result = await payload.find({ collection: 'articles', ...publicRead, where, locale,
    depth: 1, limit, page, sort: ['-publishedDate', '-id'] })
  return { articles: result.docs.map((d) => localizeArticleAuthor(d, locale)), totalDocs, totalPages, page }
}

export async function getArticleBySlug(slug: string, locale: Locale, categorySlug: string) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'articles',
    ...publicRead,
    where: { and: [
      { 'category.slug': { equals: categorySlug } },
      { slug: { equals: slug } },
    ] },
    locale,
    depth: 2,
    limit: 1,
  })
  if (res.docs[0] || locale !== 'en') return localizeArticleAuthor(res.docs[0] ?? null, locale)
  // A canonical URL wins over legacy aliases. Ambiguous recovered aliases
  // require reconciliation rather than choosing an unrelated article.
  const aliases = await payload.find({ collection: 'articles', ...publicRead, locale, depth: 2, limit: 2,
    where: { and: [{ 'category.slug': { equals: categorySlug } }, { slugEn: { equals: slug } }] } })
  return aliases.totalDocs === 1 ? localizeArticleAuthor(aliases.docs[0], locale) : null
}

export async function listArticlesByCategorySlug(
  categorySlug: string,
  locale: Locale,
  limit = 12,
  page = 1,
): Promise<{ category: Category | null; articles: Article[]; totalDocs: number; totalPages: number; page: number }> {
  const payload = await getPayloadClient()
  const cat = await payload.find({
    collection: 'categories',
    ...publicRead,
    where: { slug: { equals: categorySlug } },
    locale,
    depth: 0,
    limit: 1,
  })
  const category = cat.docs[0]
  if (!category) return { category: null, articles: [], totalDocs: 0, totalPages: 1, page: 1 }
  return { category, ...await articleArchive({ category: { equals: category.id } }, locale, limit, page) }
}

export async function listLatestArticles(locale: Locale, limit = 6) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'articles',
    ...publicRead,
    locale,
    depth: 1,
    limit,
    sort: '-publishedDate',
  })
  return res.docs.map((d) => localizeArticleAuthor(d, locale))
}

export async function listRelatedArticles(
  excludeId: number,
  categoryId: number,
  locale: Locale,
  limit = 3,
) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'articles',
    ...publicRead,
    where: {
      and: [
        { id: { not_equals: excludeId } },
        { category: { equals: categoryId } },
      ],
    },
    locale,
    depth: 1,
    limit,
    sort: '-publishedDate',
  })
  return res.docs.map((d) => localizeArticleAuthor(d, locale))
}

export async function getMediaByFilenamePrefix(prefix: string) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'media',
    ...publicRead,
    where: { filename: { like: prefix } },
    depth: 0,
    limit: 1,
  })
  return res.docs[0] ?? null
}

export async function getHubHeroMedia(sectionKey: string) {
  return getMediaByFilenamePrefix(`hero-${sectionKey}`)
}

export async function getHomeHeroMedia() {
  return getMediaByFilenamePrefix('home-hero-feature')
}

export async function getFeaturedHomepageArticle(locale: Locale) {
  const payload = await getPayloadClient()
  // Try the FeaturedContent global first
  try {
    const featured = await payload.findGlobal({
      slug: 'featured-content',
      ...publicRead,
      depth: 2,
      locale,
    })
    const heroId =
      typeof featured?.heroArticle === 'object'
        ? (featured.heroArticle as { id?: number } | null)?.id
        : (featured?.heroArticle as number | undefined)
    if (heroId) {
      const article = await payload.findByID({
        collection: 'articles',
        ...publicRead,
        id: heroId,
        locale,
        depth: 2,
      })
      if (article) return localizeArticleAuthor(article, locale)
    }
  } catch {
    // global may be empty — fall through
  }
  // Fallback: most recent article
  const recent = await payload.find({
    collection: 'articles',
    ...publicRead,
    locale,
    depth: 2,
    limit: 1,
    sort: '-publishedDate',
  })
  return localizeArticleAuthor(recent.docs[0] ?? null, locale)
}

export async function listAuthors(locale: Locale) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'authors',
    ...publicRead,
    locale,
    depth: 1,
    limit: 50,
    sort: 'name',
  })
  return res.docs.map((a) => localizeAuthor(a, locale))
}

export async function getAuthorBySlug(slug: string, locale: Locale) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'authors',
    ...publicRead,
    where: { slug: { equals: slug } },
    locale,
    depth: 1,
    limit: 1,
  })
  return localizeAuthor(res.docs[0] ?? null, locale)
}

// July signature (a flat list, no pagination UI); drafts hidden by publicRead.
export async function listArticlesByAuthorId(authorId: number, locale: Locale, limit = 24) {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'articles',
    ...publicRead,
    where: { author: { equals: authorId } },
    locale,
    depth: 1,
    limit,
    sort: '-publishedDate',
  })
  return res.docs.map((d) => localizeArticleAuthor(d, locale))
}

export async function listAllArticleSlugs() {
  const payload = await getPayloadClient()
  const articles: Article[] = []
  let page = 1
  while (true) {
    const result = await payload.find({ collection: 'articles', ...publicRead,
      locale: 'all' as never, depth: 1, limit: 500, page, sort: 'id' })
    articles.push(...result.docs)
    if (!result.hasNextPage) return articles
    page++
  }
}

// ---- Footer global (CMS-editable footer) ----
// Local shapes mirror src/globals/Footer.ts. Typed here (rather than relying on
// the generated payload-types.ts) so the footer can ship without regenerating
// types against the pooled DB. SiteFooter.tsx applies built-in fallbacks.
export type FooterLink = { label?: string | null; href?: string | null; external?: boolean | null }
export type FooterColumn = { heading?: string | null; links?: FooterLink[] | null }
export type FooterOffice = {
  label?: string | null
  name?: string | null
  address?: string | null
  email?: string | null
  phones?: string | null
}
export type FooterData = {
  brandName?: string | null
  brandTagline?: string | null
  intro?: string | null
  linkColumns?: FooterColumn[] | null
  offices?: FooterOffice[] | null
  copyrightLine?: string | null
}

export async function getFooter(locale: Locale): Promise<FooterData | null> {
  try {
    const payload = await getPayloadClient()
    const footer = await payload.findGlobal({ slug: 'footer', ...publicRead, locale, depth: 0 })
    return (footer ?? null) as unknown as FooterData | null
  } catch {
    // Global unreadable (e.g. schema not yet synced) — let the footer fall back.
    return null
  }
}
