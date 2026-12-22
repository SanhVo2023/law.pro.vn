import type { Metadata } from 'next'

// Root-level metadata is intentionally minimal — the per-locale layout
// (src/app/[locale]/layout.tsx) supplies the localized title default +
// template. Defining a `title.template` at BOTH levels causes Next to
// cascade-append the brand twice ("Foo | The Apolo Review | The Apolo
// Review"), which the 2026-05-18 UI audit flagged as CX-1.
export const metadata: Metadata = {
  robots: process.env.APOLO_ENVIRONMENT === 'production' ? undefined : { index: false, follow: false },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://law.pro.vn'),
  // Jurion & Partners icon set (official file 02). /favicon.ico lives in public/.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
      { url: '/asset/jurion/icon-32.png', type: 'image/png', sizes: '32x32' },
      { url: '/asset/jurion/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/asset/jurion/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [{ url: '/asset/jurion/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children
}
