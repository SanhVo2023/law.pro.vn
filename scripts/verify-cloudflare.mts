import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Article } from '../src/payload-types.js'
import { fixture } from './worker-fixture.mjs'
import { verifyUserAccess } from './verify-user-access.mjs'
import { verifyPublicationMigration, verifyPublicationAccess } from './verify-publication.js'

const stateDirectory = '.wrangler/integration/' + randomUUID()
delete process.env.CLOUDFLARE_ENV
Object.assign(process.env, {
  NODE_ENV: 'production', APOLO_LOCAL_TEST: 'true', CLOUDFLARE_REMOTE: 'false',
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false', APOLO_LOCAL_STATE: stateDirectory + '/v3',
  PAYLOAD_SECRET: fixture.secret, NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:8881',
})

function richText(text: string): NonNullable<Article['content']> {
  return { root: { type: 'root', direction: null, format: '', indent: 0, version: 1, children: [
    { type: 'paragraph', direction: null, format: '', indent: 0, version: 1, children: [
      { type: 'text', text, detail: 0, format: 0, mode: 'normal', style: '', version: 1 },
    ] },
  ] } }
}

const { getBindings, disposeBindings } = await import('../src/lib/cloudflare.js')
let failed = false
try {
  // OpenNext preview initializes its default state, not Wrangler's --persist-to.
  // Initialize the tag cache in this isolated fixture before Worker acceptance.
  const bindings = await getBindings()
  assert.ok(bindings.NEXT_TAG_CACHE_D1, 'The isolated fixture needs a D1 tag-cache binding')
  await bindings.NEXT_TAG_CACHE_D1.prepare(
    'CREATE TABLE IF NOT EXISTS revalidations (tag TEXT NOT NULL, revalidatedAt INTEGER NOT NULL, stale INTEGER, expire INTEGER default NULL, UNIQUE(tag) ON CONFLICT REPLACE)',
  ).run()
  const { getPayload, createLocalReq } = await import('payload')
  const { default: config } = await import('../src/payload.config.js')
  const payload = await getPayload({ config })
  // Exercise reviewed D1 migrations, never development schema pushing.
  const { migrations } = await import('../src/migrations/index.js')
  assert.ok(migrations.length > 0)
  const migrationArgs = { db: payload.db.drizzle, payload, req: await createLocalReq({}, payload) }
  for (const migration of migrations) {
    if (migration.name.endsWith('journal_publication_versions')) await verifyPublicationMigration(migration, migrationArgs)
    else await migration.up(migrationArgs)
  }
  const admin = await payload.create({ collection: 'users', data: {
    email: fixture.email, password: fixture.password, role: 'admin',
  } })
  const login = await payload.login({ collection: 'users', data: {
    email: fixture.email, password: fixture.password,
  } })
  assert.ok(login.user)
  assert.equal(login.user.id, admin.id)
  assert.ok(login.token)
  const editor = await verifyUserAccess(payload, admin)

  const image = Buffer.from(fixture.png, 'base64')
  const media = await payload.create({ collection: 'media', locale: 'vi', data: { alt: 'Ảnh thử nghiệm' },
    file: { data: image, name: 'local-original.png', mimetype: 'image/png', size: image.length } })
  const { R2 } = await getBindings()
  const original = await R2.get('law.pro.vn/local-original.png')
  assert.ok(original)
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), image)
  assert.match(media.url || '', /^http:\/\/127\.0\.0\.1:8881\/api\/media\/file\//)
  await R2.put('law.pro.vn/local-legacy-og.png', image, { httpMetadata: { contentType: 'image/png' } })
  await payload.update({ collection: 'media', id: media.id, locale: 'en', data: {
    alt: 'Local English image', sizes: { og: { filename: 'local-legacy-og.png',
      width: 1200, height: 630, mimeType: 'image/png', filesize: image.length } },
  } })
  const editedMedia = await payload.update({ collection: 'media', id: media.id, locale: 'vi',
    data: { caption: 'Chú thích thử nghiệm' } })
  assert.equal(editedMedia.prefix, 'law.pro.vn')
  assert.equal(editedMedia.sizes?.og?.filename, 'local-legacy-og.png')
  assert.match(editedMedia.sizes?.og?.url || '', /local-legacy-og\.png/)

  const category = await payload.create({ collection: 'categories', locale: 'vi', data: {
    name: 'Thực tiễn thử nghiệm', slug: 'thuc-tien-xet-xu', slugEn: 'court-practice-vietnam', featuredImage: media.id,
  } })
  await payload.update({ collection: 'categories', id: category.id, locale: 'en', data: { name: 'Local court practice' } })
  const author = await payload.create({ collection: 'authors', data: {
    name: 'Local author', slug: 'local-author', photo: media.id,
  } })
  const tag = await payload.create({ collection: 'tags', data: { name: 'Local tag', slug: 'local-tag' } })
  const series = await payload.create({ collection: 'series', data: { title: 'Local series', slug: 'local-series' } })
  const article = await payload.create({ collection: 'articles', locale: 'vi', data: { _status: 'published',
    title: 'Bài phân tích thử nghiệm', slug: 'published-local', slugEn: 'local-english-analysis',
    category: category.id, author: author.id, tags: [tag.id], series: series.id, seriesOrder: 1,
    publishedDate: '2026-01-01T00:00:00.000Z', featuredImage: media.id,
    content: richText('Nội dung phân tích tiếng Việt.'), keyTakeaways: [{ point: 'Điểm thử nghiệm' }],
    footnotes: [{ body: 'Chú thích thử nghiệm', url: 'https://example.invalid/citation' }],
  } })
  await payload.update({ collection: 'articles', id: article.id, locale: 'en', data: { _status: 'published',
    title: 'Local English analysis', content: richText('Local English analysis body.'),
    keyTakeaways: [{ point: 'Local takeaway' }], footnotes: [{ body: 'Local citation', url: 'https://example.invalid/citation' }],
  } })
  for (const [locale, title, body, takeaway] of [
    ['vi', 'Bài phân tích thử nghiệm', 'Nội dung phân tích tiếng Việt.', 'Điểm thử nghiệm'],
    ['en', 'Local English analysis', 'Local English analysis body.', 'Local takeaway'],
  ] as const) {
    const record = await payload.findByID({ collection: 'articles', id: article.id, locale, depth: 2 })
    assert.equal(record.title, title)
    assert.ok(JSON.stringify(record.content).includes(body))
    assert.equal(record.slugEn, 'local-english-analysis')
    assert.equal(record.keyTakeaways?.[0]?.point, takeaway)
    assert.equal(record.footnotes?.[0]?.url, 'https://example.invalid/citation')
    assert.equal(typeof record.category === 'object' && record.category.slugEn, 'court-practice-vietnam')
    assert.equal(typeof record.author === 'object' && record.author?.id, author.id)
    assert.equal(typeof record.series === 'object' && record.series?.id, series.id)
    assert.equal(typeof record.tags?.[0] === 'object' && record.tags[0].id, tag.id)
    assert.ok(record.readingTime && record.readingTime >= 1)
  }

  // Anonymous writes must not bypass moderation or disclose private contact data.
  const comment = await payload.create({ collection: 'comments', overrideAccess: false, data: {
    article: article.id, authorName: 'Local commenter', authorEmail: 'commenter@example.invalid',
    content: 'Local pending comment', approved: true,
  } })
  assert.notEqual(comment.approved, true)
  assert.equal((await payload.find({ collection: 'comments', overrideAccess: false })).totalDocs, 0)
  await assert.rejects(payload.update({ collection: 'comments', id: comment.id, overrideAccess: false,
    data: { approved: true } }))
  await payload.update({ collection: 'comments', id: comment.id, overrideAccess: false, user: admin, data: { approved: true } })
  const publicComment = await payload.findByID({ collection: 'comments', id: comment.id, overrideAccess: false })
  assert.equal(publicComment.content, 'Local pending comment')
  assert.ok(!publicComment.authorEmail)
  assert.equal((await payload.findByID({ collection: 'comments', id: comment.id, overrideAccess: false, user: admin })).authorEmail,
    'commenter@example.invalid')
  const subscriber = await payload.create({ collection: 'newsletter-subscribers', overrideAccess: false,
    data: { email: 'subscriber@example.invalid', locale: 'en' } })
  assert.ok(subscriber.id)
  await assert.rejects(payload.find({ collection: 'newsletter-subscribers', overrideAccess: false }))
  await assert.rejects(payload.create({ collection: 'newsletter-subscribers', overrideAccess: false,
    data: { email: 'subscriber@example.invalid', locale: 'en' } }))
  assert.equal((await payload.findByID({ collection: 'newsletter-subscribers', id: subscriber.id, user: admin, overrideAccess: false })).locale, 'en')

  await payload.updateGlobal({ slug: 'site-settings', locale: 'vi', data: { tagline: 'Tạp chí thử nghiệm' } })
  await payload.updateGlobal({ slug: 'site-settings', locale: 'en', data: { tagline: 'Local English review' } })
  assert.equal((await payload.findGlobal({ slug: 'site-settings', locale: 'vi' })).tagline, 'Tạp chí thử nghiệm')
  assert.equal((await payload.findGlobal({ slug: 'site-settings', locale: 'en' })).tagline, 'Local English review')
  await assert.rejects(payload.create({ collection: 'categories', overrideAccess: false,
    data: { name: 'Unauthorized fixture', slug: 'unauthorized' } }))

  const publicationAccess = await verifyPublicationAccess(payload, admin, editor, category.id, author.id)
  const foreignKeys = await payload.db.drizzle.$client.prepare('PRAGMA foreign_key_check').all()
  assert.equal(foreignKeys.results.length, 0, 'D1 fixture relationships must remain valid')
  mkdirSync(stateDirectory, { recursive: true })
  writeFileSync(stateDirectory + '/fixture.json', JSON.stringify({ stateDirectory, articleId: article.id,
    categoryId: category.id, authorId: author.id, mediaId: media.id, commentId: comment.id, subscriberId: subscriber.id, publicationAccess }, null, 2) + '\n')
  console.log('PASS: D1 login, bilingual Lexical content, relations, moderation, private subscribers, and prefixed R2 media')
  console.log('Preview state directory: ' + stateDirectory)
} catch (error) {
  failed = true
  console.error(error)
} finally {
  await disposeBindings()
}
process.exitCode = failed ? 1 : 0
