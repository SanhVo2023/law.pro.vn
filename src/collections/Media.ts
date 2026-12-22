import type { CollectionConfig } from 'payload'
import { r2UrlForFilename } from '../lib/r2-media-map'

// Historical display aliases use this site's R2-backed media endpoint.
// New uploads retain their absolute Payload media URL. OpenNext routes relative
// image sources through static assets, which cannot serve CMS API endpoints.
function rewriteUrl(filename: unknown, fallbackUrl: unknown): unknown {
  const r2 = r2UrlForFilename(filename)
  return r2 ?? fallbackUrl
}

function rewriteSizes(filename: unknown, sizes: unknown): unknown {
  if (!sizes || typeof sizes !== 'object') return sizes
  const r2 = r2UrlForFilename(filename)
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(sizes as Record<string, unknown>)) {
    if (v && typeof v === 'object' && 'url' in (v as object)) {
      // For manifest-backed files we point every size at the preserved display alias;
      // next/image optimises (resizes/format) on-demand via /_next/image.
      const sizeUrl = r2 ?? (v as { url: unknown }).url
      out[k] = { ...(v as object), url: sizeUrl }
    } else {
      out[k] = v
    }
  }
  return out
}

export const Media: CollectionConfig = {
  slug: 'media',
  access: { read: () => true },
  upload: {
    imageSizes: [
      { name: 'thumbnail', width: 400, height: 300, position: 'centre' },
      { name: 'card', width: 768, height: 512, position: 'centre' },
      { name: 'hero', width: 1920, height: 1080, position: 'centre' },
      { name: 'og', width: 1200, height: 630, position: 'centre' },
    ],
    crop: false,
    focalPoint: false,
    mimeTypes: ['image/*'],
  },
  fields: [
    { name: 'alt', type: 'text', required: true, localized: true },
    { name: 'caption', type: 'text', localized: true },
    { name: 'credit', type: 'text' },
    // Retain the source prefix field and existing object keys during migration.
    {
      name: 'prefix',
      type: 'text',
      admin: { hidden: true, readOnly: true },
      defaultValue: 'law.pro.vn',
    },
  ],
  hooks: {
    afterRead: [
      ({ doc }) => {
        if (!doc) return doc
        try {
          return {
            ...doc,
            url: rewriteUrl(doc.filename, doc.url),
            thumbnailURL: rewriteUrl(doc.filename, doc.thumbnailURL),
            sizes: rewriteSizes(doc.filename, doc.sizes),
          }
        } catch (err) {
          // Never let URL rewriting break a Media read — falling back to the
          // raw doc means the worst case is broken images on a single record,
          // not 500s on every page that touches Media (hubs, articles, etc.).
          console.error('[Media.afterRead] rewrite failed:', err)
          return doc
        }
      },
    ],
  },
}
