import { getBindings } from '@/lib/cloudflare'
import { legacyMediaKey } from '@/lib/r2-media-map'

export const dynamic = 'force-dynamic'

// Only the reviewed historical display aliases are exposed. Originals and new
// uploads continue through Payload; arbitrary R2 keys cannot use this route.
export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const key = legacyMediaKey((await params).filename)
  if (!key) return new Response(null, { status: 404 })
  const { R2 } = await getBindings()
  const object = await R2.get(key)
  if (!object) return new Response(null, { status: 404 })
  const headers = new Headers({
    'Content-Type': 'image/webp',
    'Cache-Control': 'public, max-age=3600',
    'ETag': object.httpEtag,
    'X-Content-Type-Options': 'nosniff',
  })
  if (request.headers.get('if-none-match') === object.httpEtag) {
    return new Response(null, { status: 304, headers })
  }
  headers.set('Content-Length', String(object.size))
  return new Response(object.body, { headers })
}
