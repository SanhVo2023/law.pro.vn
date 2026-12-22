/**
 * Image delivery for CMS media.
 *
 * The Media collection returns absolute URLs on NEXT_PUBLIC_SITE_URL
 * (e.g. https://law.pro.vn/api/legacy-media/post-3.webp). Sending those
 * through /_next/image makes the optimizer fetch the public domain, which
 * fails whenever that domain is not (yet) served by this Worker, so every
 * hero, card and avatar broke on the workers.dev host.
 *
 * Same-site media therefore renders as a same-host relative path, outside
 * the optimizer: the browser asks whichever host served the page, and the
 * Worker answers from R2. Relative /api/* paths must never go through
 * /_next/image either, because OpenNext resolves relative optimizer sources
 * against static assets only. Static /public files keep the optimizer.
 *
 * OG tags and JSON-LD keep the absolute URLs from the CMS.
 */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://law.pro.vn'

function hostOf(url: string): string | null {
  try {
    return new URL(url).host.toLowerCase()
  } catch {
    return null
  }
}

// The configured origin plus the public domain, so records written while the
// site ran on another origin still resolve on the host serving the page.
const SAME_SITE_HOSTS = new Set(
  [hostOf(SITE_URL), 'law.pro.vn', 'www.law.pro.vn'].filter((h): h is string => Boolean(h)),
)

const MEDIA_PATH = /^\/api\/(media\/file|legacy-media)\//

/** Same-host relative path for this site's media; other URLs are returned unchanged. */
export function siteMediaSrc(url?: string | null): string | null {
  if (!url) return null
  const value = url.trim()
  if (!value) return null
  if (value.startsWith('/') && !value.startsWith('//')) return value
  try {
    const parsed = new URL(value.startsWith('//') ? `https:${value}` : value)
    const host = parsed.host.toLowerCase()
    // This app's own Worker hosts (production and preview) also count as same-site.
    const ownWorker = host.endsWith('.workers.dev') && host.includes('law-pro-vn') && MEDIA_PATH.test(parsed.pathname)
    if (SAME_SITE_HOSTS.has(host) || ownWorker) {
      return `${parsed.pathname}${parsed.search}`
    }
    return value
  } catch {
    return null
  }
}

/** Only files shipped in /public may use the image optimizer. */
export function needsUnoptimized(src: string): boolean {
  return !src.startsWith('/') || src.startsWith('//') || src.startsWith('/api/')
}
