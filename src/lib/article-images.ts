/**
 * Article image selection for cards, hubs, the home page and article heroes.
 *
 * 1. Replacements (audit 23/12/2026): a few July CMS illustrations were
 *    clearly AI-made (disembodied arms, invented writing, bent objects). They
 *    are replaced in code by slug; the CMS record and its R2 file stay as
 *    they are, so removing an entry here restores the original.
 * 2. The article's own CMS image.
 * 3. A per-section editorial fallback, so an article published without an
 *    image still shows a finished card and hero.
 *
 * All files live in /public/images/articles (no people, no text; one style).
 */
const DIR = '/images/articles'

const REPLACEMENTS: Record<string, string> = {
  'xu-huong-xet-xu-ly-hon-tai-san-lon': `${DIR}/xu-huong-xet-xu-ly-hon-tai-san-lon.webp`,
  'chien-luoc-chuan-bi-ho-so-tranh-chap-dat-dai': `${DIR}/chien-luoc-chuan-bi-ho-so-tranh-chap-dat-dai.webp`,
  'chien-thuat-phan-bac-lap-luan-doi-phuong': `${DIR}/chien-thuat-phan-bac-lap-luan-doi-phuong.webp`,
  'danh-gia-chung-cu-trong-tranh-chap-hop-dong': `${DIR}/danh-gia-chung-cu-trong-tranh-chap-hop-dong.webp`,
  'ky-nang-xet-hoi-nhan-chung-tai-toa': `${DIR}/ky-nang-xet-hoi-nhan-chung-tai-toa.webp`,
}

const SECTION_FALLBACKS: Record<string, string> = {
  'thuc-tien-xet-xu': `${DIR}/fallback-thuc-tien-xet-xu.webp`,
  'chien-luoc-ho-so': `${DIR}/fallback-chien-luoc-ho-so.webp`,
  'danh-gia-chung-cu': `${DIR}/fallback-danh-gia-chung-cu.webp`,
  'ky-nang-tranh-tung': `${DIR}/fallback-ky-nang-tranh-tung.webp`,
  'goc-nhin-nghe-luat': `${DIR}/fallback-goc-nhin-nghe-luat.webp`,
  'binh-luan-ban-an': `${DIR}/fallback-binh-luan-ban-an.webp`,
}

const DEFAULT_FALLBACK = SECTION_FALLBACKS['thuc-tien-xet-xu']

function mediaUrlOf(media: unknown): string | null {
  if (!media || typeof media !== 'object') return null
  const url = (media as { url?: unknown }).url
  return typeof url === 'string' && url.trim() ? url : null
}

/** The section fallback for a category slug (VI slug, as stored in the CMS). */
export function sectionFallbackImage(categorySlug?: string | null): string {
  return (categorySlug && SECTION_FALLBACKS[categorySlug]) || DEFAULT_FALLBACK
}

/** The image to show for an article: replacement, else CMS media, else the section fallback. */
export function articleImageUrl(
  article: { slug?: string | null; featuredImage?: unknown } | null | undefined,
  categorySlug?: string | null,
): string {
  const slug = article?.slug || ''
  return REPLACEMENTS[slug] || mediaUrlOf(article?.featuredImage) || sectionFallbackImage(categorySlug)
}

/** True when the shown image is not the article's own CMS media (its alt text does not apply). */
export function isReplacedImage(slug?: string | null): boolean {
  return !!slug && Object.prototype.hasOwnProperty.call(REPLACEMENTS, slug)
}
