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
  // 27/12/2026: four commentary pieces public in July 2026 were rewritten on their real subject
  // (two now general analyses in Chiến lược hồ sơ), so their old URLs move permanently.
  async redirects() {
    const moved: Array<[string, string, string, string]> = [
      // [old slug, new VI section, new EN section, new slug]
      ['binh-luan-an-le-09-2016-hop-dong-mua-ban-nha', 'binh-luan-ban-an', 'case-commentary-vietnam', 'binh-luan-an-le-09-2016-lai-cham-thanh-toan'],
      ['binh-luan-an-le-42-2021-boi-thuong-vi-pham-hop-dong', 'binh-luan-ban-an', 'case-commentary-vietnam', 'binh-luan-an-le-42-2021-quyen-lua-chon-toa-an'],
      ['binh-luan-vu-an-ly-hon-yeu-to-nuoc-ngoai', 'chien-luoc-ho-so', 'litigation-strategy-vietnam', 'ly-hon-co-yeu-to-nuoc-ngoai'],
      ['binh-luan-tranh-chap-co-dong-thieu-so', 'chien-luoc-ho-so', 'litigation-strategy-vietnam', 'cong-cu-bao-ve-co-dong-thieu-so'],
    ]
    return moved.flatMap(([from, vi, en, to]) => [
      { source: `/vi/binh-luan-ban-an/${from}`, destination: `/vi/${vi}/${to}`, permanent: true },
      { source: `/en/case-commentary-vietnam/${from}`, destination: `/en/${en}/${to}`, permanent: true },
    ])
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
