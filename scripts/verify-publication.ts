import assert from 'node:assert/strict'
import type { Payload } from 'payload'
import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-d1-sqlite'
import type { User } from '../src/payload-types'

type Migration = { up: (args: MigrateUpArgs) => Promise<void>; down: (args: MigrateDownArgs) => Promise<void> }

export async function verifyPublicationMigration(migration: Migration, args: MigrateUpArgs) {
  const client = args.db.$client
  const statements = [
    "INSERT INTO media (id) VALUES (900)",
    "INSERT INTO categories (id, slug) VALUES (900, 'legacy-review')",
    "INSERT INTO authors (id, name, slug) VALUES (900, 'Legacy author', 'legacy-author')",
    "INSERT INTO tags (id, slug) VALUES (900, 'legacy-tag')",
    "INSERT INTO series (id, slug) VALUES (900, 'legacy-series')",
    "INSERT INTO articles (id, slug, slug_en, category_id, author_id, series_id, series_order, featured_image_id, published_date, reading_time) VALUES (900, 'legacy-private', 'legacy-private-en', 900, 900, 900, 2, 900, '2026-01-01T00:00:00Z', 4)",
    "INSERT INTO articles_rels (`order`, parent_id, path, tags_id) VALUES (1, 900, 'tags', 900)",
    "INSERT INTO articles_rels (`order`, parent_id, path, articles_id) VALUES (1, 900, 'relatedArticles', 900)",
    "INSERT INTO comments (id, article_id, author_name, content, approved) VALUES (900, 900, 'Legacy commenter', 'PRIVATE legacy comment', 1)",
    "INSERT INTO featured_content (id, hero_article_id) VALUES (900, 900)",
  ]
  await client.batch(statements.map(statement => client.prepare(statement)))
  for (const locale of ['vi', 'en']) {
    for (const [table, field] of [['categories', 'name'], ['authors', 'title'], ['tags', 'name'], ['series', 'title']]) {
      await client.prepare(`INSERT INTO ${table}_locales (${field}, _locale, _parent_id) VALUES (?, ?, 900)`)
        .bind('Legacy ' + locale, locale).run()
    }
    await client.prepare('INSERT INTO articles_locales (title, content, excerpt, meta_title, meta_description, meta_image_id, _locale, _parent_id) VALUES (?, ?, ?, ?, ?, 900, ?, 900)')
      .bind('PRIVATE legacy ' + locale, JSON.stringify({ root: { children: [] } }), 'Original ' + locale, 'Meta ' + locale, 'Description ' + locale, locale).run()
    await client.prepare('INSERT INTO articles_key_takeaways (_order, _parent_id, _locale, id, point) VALUES (1, 900, ?, ?, ?)')
      .bind(locale, 'takeaway-' + locale, 'Original point ' + locale).run()
    await client.prepare('INSERT INTO articles_footnotes (_order, _parent_id, _locale, id, label, body, url) VALUES (1, 900, ?, ?, ?, ?, ?)')
      .bind(locale, 'note-' + locale, 'Source ' + locale, 'Original note ' + locale, 'https://example.invalid/' + locale).run()
  }
  const tables = ['articles', 'articles_locales', 'articles_key_takeaways', 'articles_footnotes', 'articles_rels', 'comments', 'featured_content']
  const before = new Map<string, unknown>()
  for (const table of tables) before.set(table, (await client.prepare(`SELECT * FROM ${table} ORDER BY id`).all()).results)
  const broken = { ...args, db: { $client: {
    prepare: (statement: string) => client.prepare(statement),
    batch: (statements: Parameters<typeof client.batch>[0]) => client.batch([...statements, client.prepare('SELECT * FROM deliberately_missing_table')]),
  } } } as unknown as MigrateUpArgs
  await assert.rejects(migration.up(broken))
  assert.equal((await client.prepare("SELECT name FROM sqlite_master WHERE name = '_articles_v'").all()).results.length, 0)
  assert.ok(!(await client.prepare('PRAGMA table_info(articles)').all()).results.some(row => row.name === '_status'))
  await migration.up(args)
  for (const table of tables) {
    const after = (await client.prepare(`SELECT * FROM ${table} ORDER BY id`).all()).results
    if (table === 'articles') for (const row of after) { assert.equal(row._status, 'draft'); delete row._status }
    assert.deepEqual(after, before.get(table), 'Original rows retained: ' + table)
  }
  assert.equal((await client.prepare('SELECT * FROM _articles_v WHERE parent_id = 900').all()).results.length, 1)
  for (const table of ['_articles_v_locales', '_articles_v_version_key_takeaways', '_articles_v_version_footnotes', '_articles_v_rels']) {
    assert.equal((await client.prepare(`SELECT * FROM ${table}`).all()).results.length, 2, table)
  }
  await assert.rejects(migration.down(args), /rollback is blocked/)
  console.log('PASS: atomic additive migration, failed-batch rollback, original rows/relations and bilingual version backfills')
}

export async function verifyPublicationAccess(payload: Payload, admin: User, editor: User, categoryId: number, authorId: number) {
  for (const locale of ['vi', 'en'] as const) {
    const original = await payload.findByID({ collection: 'articles', id: 900, locale, draft: true, user: admin, overrideAccess: false, depth: 1 })
    assert.equal(original.title, 'PRIVATE legacy ' + locale)
    assert.equal(original.keyTakeaways?.[0]?.point, 'Original point ' + locale)
    assert.equal(original.keyTakeaways?.[0]?.id, 'takeaway-' + locale)
    assert.equal(original.footnotes?.[0]?.body, 'Original note ' + locale)
    assert.equal(original.footnotes?.[0]?.id, 'note-' + locale)
    assert.equal(original.slugEn, 'legacy-private-en')
    assert.equal(typeof original.tags?.[0] === 'object' && original.tags[0].id, 900)
    assert.equal(typeof original.relatedArticles?.[0] === 'object' && original.relatedArticles[0].id, 900)
    assert.equal(typeof original.featuredImage === 'object' && original.featuredImage?.id, 900)
  }
  await assert.rejects(payload.findByID({ collection: 'articles', id: 900, overrideAccess: false }))
  await assert.rejects(payload.findByID({ collection: 'comments', id: 900, overrideAccess: false }))
  const base = { category: categoryId, author: authorId, publishedDate: '2026-10-19T00:00:00Z' }
  const privateDoc = await payload.create({ collection: 'articles', user: editor, overrideAccess: false,
    data: { ...base, slug: 'private-local-draft', title: 'PRIVATE initial draft' } })
  assert.equal(privateDoc._status, 'draft')
  const working = await payload.create({ collection: 'articles', locale: 'vi', user: editor, overrideAccess: false,
    data: { ...base, slug: 'working-copy-local', slugEn: 'working-copy-en', title: 'Approved Vietnamese version', _status: 'published', relatedArticles: [privateDoc.id] } })
  await payload.update({ collection: 'articles', id: working.id, locale: 'en', user: editor, overrideAccess: false,
    data: { title: 'Approved English version', _status: 'published', keyTakeaways: [{ point: 'Approved point' }], footnotes: [{ body: 'Approved source' }] } })
  await payload.update({ collection: 'articles', id: working.id, locale: 'en', draft: true, user: editor, overrideAccess: false,
    data: { title: 'PRIVATE newer working copy', _status: 'draft', keyTakeaways: [{ point: 'PRIVATE point' }], footnotes: [{ body: 'PRIVATE source' }] } })
  await payload.updateGlobal({ slug: 'featured-content', data: { heroArticle: privateDoc.id, featuredArticles: [working.id, privateDoc.id] } })
  for (const locale of ['vi', 'en'] as const) {
    for (const draft of [false, true]) {
      const visible = await payload.find({ collection: 'articles', locale, draft, overrideAccess: false, pagination: false, depth: 2 })
      assert.ok(visible.docs.every(doc => doc._status === 'published'))
      assert.doesNotMatch(JSON.stringify(visible.docs), /PRIVATE/)
      await assert.rejects(payload.findByID({ collection: 'articles', id: privateDoc.id, locale, draft, overrideAccess: false }))
    }
    assert.equal((await payload.findByID({ collection: 'articles', id: working.id, locale, overrideAccess: false })).title,
      locale === 'vi' ? 'Approved Vietnamese version' : 'Approved English version')
  }
  assert.equal((await payload.findByID({ collection: 'articles', id: working.id, locale: 'en', draft: true, user: editor, overrideAccess: false })).title, 'PRIVATE newer working copy')
  assert.doesNotMatch(JSON.stringify(await payload.findGlobal({ slug: 'featured-content', overrideAccess: false, depth: 3 })), /PRIVATE/)
  await assert.rejects(payload.findVersions({ collection: 'articles', overrideAccess: false }))
  assert.ok((await payload.findVersions({ collection: 'articles', overrideAccess: false, user: editor })).docs.length)
  await assert.rejects(payload.create({ collection: 'articles', overrideAccess: false, data: { ...base, title: 'Anonymous', slug: 'anonymous', _status: 'published' } }))
  await assert.rejects(payload.update({ collection: 'articles', id: privateDoc.id, overrideAccess: false, data: { _status: 'published' } }))
  await assert.rejects(payload.delete({ collection: 'articles', id: privateDoc.id, overrideAccess: false }))
  await assert.rejects(payload.create({ collection: 'articles', overrideAccess: false, user: editor, data: { title: 'Missing required fields' }, draft: true }))
  await assert.rejects(payload.create({ collection: 'comments', overrideAccess: false, data: { article: privateDoc.id, authorName: 'Anonymous', content: 'Hidden article' } }))
  const category = await payload.create({ collection: 'categories', data: { name: 'Archive acceptance', slug: 'chien-luoc-ho-so', slugEn: 'litigation-strategy-vietnam' } })
  const author = await payload.create({ collection: 'authors', data: { name: 'Archive author', slug: 'archive-author' } })
  for (let index = 1; index <= 15; index++) await payload.create({ collection: 'articles', data: {
    category: category.id, author: author.id, slug: 'archive-check-' + index, title: (index <= 13 ? 'Archive approved ' : 'PRIVATE archive ') + index,
    publishedDate: `2026-09-${String(index).padStart(2, '0')}T00:00:00Z`, _status: index <= 13 ? 'published' : 'draft',
  } })
  console.log('PASS: draft/version access, editor permissions, approved revision isolation, hidden relationships/comments and archive fixtures')
  return { privateId: privateDoc.id, workingId: working.id, archiveCategoryId: category.id, archiveAuthorId: author.id }
}
