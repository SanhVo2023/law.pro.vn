import type { NextConfig } from 'next'
import { withPayload } from '@payloadcms/next/withPayload'
import createNextIntlPlugin from 'next-intl/plugin'
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'

initOpenNextCloudflareForDev({ remoteBindings: false })
const siteOrigin = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000')

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  serverExternalPackages: ['jose'],
  images: {
    // Disposable local CMS images are served from this loopback origin.
    // Keep the private-IP restriction enabled in production and ordinary dev.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === 'development' && process.env.APOLO_LOCAL_TEST === 'true',
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: siteOrigin.protocol === 'http:' ? 'http' : 'https',
        hostname: siteOrigin.hostname,
        port: siteOrigin.port,
        pathname: '/api/media/file/**',
      },
      {
        protocol: siteOrigin.protocol === 'http:' ? 'http' : 'https',
        hostname: siteOrigin.hostname,
        port: siteOrigin.port,
        pathname: '/api/legacy-media/**',
      },
    ],
  },
  // Generate localized pages serially against the local D1 rehearsal.
  experimental: {
    cpus: 1,
    staticGenerationMinPagesPerWorker: 1000,
    staticGenerationMaxConcurrency: 1,
    staticGenerationRetryCount: 3,
  },
}

export default withNextIntl(withPayload(nextConfig, { devBundleServerPackages: false }))
