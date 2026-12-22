/**
 * Historical display aliases now resolve through this site's bound R2 bucket.
 * The generated source map remains an allowlist and recovery provenance only.
 *
 * The lookup table is generated at build time by scripts/generate-r2-map.mjs
 * (run via `predev`/`prebuild`). The generator strips out everything in
 * image-assets.json except {filename → URL}, omitting historical preview
 * thumbnails from the Worker bundle.
 *
 * Preserve existing uploaded-file aliases during migration. New native R2
 * uploads without a legacy mapping retain their Payload media URL.
 */
import { r2MediaMap } from './r2-media-map.generated'

export function r2UrlForFilename(filename: unknown): string | null {
  if (!legacyMediaKey(filename)) return null
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  return new URL('/api/legacy-media/' + encodeURIComponent(filename as string), origin).href
}

export function legacyMediaKey(filename: unknown): string | null {
  if (typeof filename !== 'string' || !/^[a-zA-Z0-9_-]+\.webp$/.test(filename)) return null
  if (!Object.prototype.hasOwnProperty.call(r2MediaMap, filename)) return null
  return 'legacy-display/' + filename
}
