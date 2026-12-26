import { cloudflareCMSEmail } from './lib/cms-email'
import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
import { text, integer } from 'drizzle-orm/sqlite-core'
import {
  lexicalEditor,
  HeadingFeature,
  BlockquoteFeature,
  LinkFeature,
  UnorderedListFeature,
  OrderedListFeature,
  BoldFeature,
  ItalicFeature,
  UnderlineFeature,
  StrikethroughFeature,
  InlineCodeFeature,
  HorizontalRuleFeature,
  UploadFeature,
  FixedToolbarFeature,
} from '@payloadcms/richtext-lexical'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { r2Storage } from '@payloadcms/storage-r2'
import { getBindings } from './lib/cloudflare'
import { withCollectionRevalidation, withGlobalRevalidation } from './lib/revalidate-hook'

// Globals
import { SiteSettings } from './globals/SiteSettings'
import { Header } from './globals/Header'
import { Footer } from './globals/Footer'
import { FeaturedContent } from './globals/FeaturedContent'
import { ContactSettings } from './globals/ContactSettings'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Categories } from './collections/Categories'
import { Tags } from './collections/Tags'
import { Authors } from './collections/Authors'
import { Series } from './collections/Series'
import { Articles } from './collections/Articles'
import { NewsletterSubscribers } from './collections/NewsletterSubscribers'
import { ContactSubmissions } from './collections/ContactSubmissions'
import { Comments } from './collections/Comments'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

if (!process.env.PAYLOAD_SECRET) throw new Error('PAYLOAD_SECRET required')
const bindings = await getBindings()

// Origins allowed to send authenticated (cookie) requests to the Payload API.
// Without the live domain(s) here, the admin loads and reads (GET) succeed but
// every Save (POST/PATCH/DELETE) returns 403 on the custom domain: a browser
// attaches an Origin header, and Payload rejects cookie-authed mutations whose
// origin is neither serverURL nor in this whitelist (CSRF protection). Node
// fetch sends no Origin, which is why server-side scripts never tripped it.
// Diagnose: GET /api/users/me returns the user (cookie valid) while a Save 403s
// => CSRF/origin mismatch. Includes apex + www, NEXT_PUBLIC_SITE_URL, localhost.
const allowedOrigins = Array.from(
  new Set(
    [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://law.pro.vn',
      'https://www.law.pro.vn',
      // The Worker addresses: until the domain moves to Cloudflare the owner signs
      // in at the workers.dev address, and without them every save returned 403
      // (owner report, 10/12/2026).
      'https://apolo-law-pro-vn.apololawyers.workers.dev',
      'https://apolo-law-pro-vn-preview.apololawyers.workers.dev',
      process.env.NEXT_PUBLIC_SITE_URL,
    ].filter((o): o is string => Boolean(o)),
  ),
)

export default buildConfig({
  email: cloudflareCMSEmail({ binding: bindings.EMAIL, from: bindings.EMAIL_FROM, name: 'The Jurion Review' }),
  serverURL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  secret: process.env.PAYLOAD_SECRET,
  // Cloudflare Workers rejects PBKDF2 above 100,000 iterations. Payload 3.93+ supports this natively
  // (hash prefix pbkdf2-sha256-100k-v1:), replacing the node_modules patch used up to 3.91.
  auth: { passwordHashIterations: 100000 },
  cors: allowedOrigins,
  csrf: allowedOrigins,
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      titleSuffix: ' — The Jurion Review',
      // Jurion & Partners icon (official file 02) instead of Payload's default.
      icons: [
        { rel: 'icon', type: 'image/x-icon', url: '/favicon.ico' },
        { rel: 'apple-touch-icon', type: 'image/png', url: '/asset/jurion/apple-touch-icon.png' },
      ],
    },
  },
  collections: [
    Users, NewsletterSubscribers, ContactSubmissions,
    ...[Media, Pages, Categories, Tags, Authors, Series, Articles, Comments].map(withCollectionRevalidation),
  ],
  globals: [ContactSettings, SiteSettings, Header, Footer, FeaturedContent].map(withGlobalRevalidation),
  localization: {
    locales: [
      { label: 'Vietnamese', code: 'vi' },
      { label: 'English', code: 'en' },
    ],
    defaultLocale: 'vi',
    fallback: true,
  },
  editor: lexicalEditor({
    features: () => [
      HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      StrikethroughFeature(),
      InlineCodeFeature(),
      BlockquoteFeature(),
      UnorderedListFeature(),
      OrderedListFeature(),
      HorizontalRuleFeature(),
      LinkFeature({ enabledCollections: ['pages', 'articles'] }),
      UploadFeature({ collections: { media: { fields: [] } } }),
      FixedToolbarFeature(),
    ],
  }),
  db: sqliteD1Adapter({
    binding: bindings.D1,
    push: false,
    afterSchemaInit: [({ schema, extendTable }) => {
      // Drafts still validate required fields. Retain the original parent and
      // array constraints instead of rebuilding tables with cascading relations.
      extendTable({ table: schema.tables.articles, columns: {
        slug: text('slug').notNull(), category_id: integer('category_id').notNull(),
        published_date: text('published_date').notNull(),
      } })
      extendTable({ table: schema.tables.articles_locales, columns: { title: text('title').notNull() } })
      extendTable({ table: schema.tables.articles_key_takeaways, columns: { point: text('point').notNull() } })
      extendTable({ table: schema.tables.articles_footnotes, columns: { body: text('body').notNull() } })
      return schema
    }],
  }),
  logger: { options: { enabled: true }, destination: { write: (message: string) => console.log(message.trimEnd()) } },
  plugins: [
    seoPlugin({
      collections: ['articles', 'pages', 'categories', 'series', 'authors'],
      uploadsCollection: 'media',
      generateTitle: ({ doc }) =>
        `${typeof doc?.title === 'string' ? doc.title : 'The Jurion Review'} | Phân tích pháp lý chuyên sâu`,
      generateDescription: ({ doc }) =>
        typeof doc?.excerpt === 'string' ? doc.excerpt : '',
    }),
    // Preserve existing object keys and serve new uploads through Payload access checks.
    r2Storage({ bucket: bindings.R2, collections: { media: { prefix: 'law.pro.vn' } } }),
  ],
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
