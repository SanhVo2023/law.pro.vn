import { notFound } from 'next/navigation'

// Unknown paths inside a locale (e.g. /vi/khong-ton-tai) must render the
// designed [locale]/not-found page inside the site shell. Without this
// catch-all, Next falls back to its bare default 404 screen. Static and
// dynamic routes always match first; this only receives true misses.
export default function UnknownPath(): never {
  notFound()
}
