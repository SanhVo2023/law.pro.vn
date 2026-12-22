// Visual acceptance data only. Refuse paths outside disposable integration state.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fixture } from './worker-fixture.mjs'
import type { Article } from '../src/payload-types.js'
import { SECTIONS } from '../src/lib/sections.js'

const directory = path.resolve(process.argv[2] || '')
assert.ok(directory.startsWith(path.resolve('.wrangler/integration') + path.sep), 'Pass disposable integration state')
const state = JSON.parse(readFileSync(path.join(directory, 'fixture.json'), 'utf8'))
delete process.env.CLOUDFLARE_ENV
Object.assign(process.env, { NODE_ENV: 'production', APOLO_LOCAL_TEST: 'true', CLOUDFLARE_REMOTE: 'false',
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false', APOLO_LOCAL_STATE: path.join(directory, 'v3'),
  PAYLOAD_SECRET: fixture.secret, NEXT_PUBLIC_SITE_URL: 'http://localhost:8881' })

function content(locale: 'vi' | 'en'): NonNullable<Article['content']> {
  const text = (value: string) => ({ type: 'text', text: value, detail: 0, format: 0, mode: 'normal', style: '', version: 1 })
  const paragraph = locale === 'vi' ? 'Nội dung minh họa dùng để kiểm tra giao diện. Đây không phải bài tư vấn pháp lý. Bản xem trước giúp kiểm tra bố cục, khả năng đọc và các đường dẫn.' : 'Illustrative content for interface testing. This is not legal advice. The preview checks layout, readable text and navigation links.'
  return { root: { type: 'root', direction: null, format: '', indent: 0, version: 1, children: [
    { type: 'heading', tag: 'h1', direction: null, format: '', indent: 0, version: 1, children: [text(locale === 'vi' ? 'Câu hỏi nghiên cứu' : 'The research question')] },
    { type: 'paragraph', direction: null, format: '', indent: 0, version: 1, children: [text(paragraph)] },
    { type: 'heading', tag: 'h2', direction: null, format: '', indent: 0, version: 1, children: [text(locale === 'vi' ? 'Đọc tài liệu' : 'Reading the materials')] },
    { type: 'paragraph', direction: null, format: '', indent: 0, version: 1, children: [text(paragraph)] },
    { type: 'heading', tag: 'h3', direction: null, format: '', indent: 0, version: 1, children: [text(locale === 'vi' ? 'Đọc tài liệu' : 'Reading the materials')] },
    { type: 'paragraph', direction: null, format: '', indent: 0, version: 1, children: [text(paragraph)] },
  ] } }
}

const { disposeBindings } = await import('../src/lib/cloudflare.js')
try {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../src/payload.config.js')
  const payload = await getPayload({ config })
  const original = await payload.findByID({ collection: 'articles', id: state.articleId })
  assert.equal(original.slug, 'published-local', 'Expected integration fixture')
  const titles = [
    ['Đọc và nghiên cứu một quyết định tố tụng', 'Reading and researching a procedural decision'],
    ['Sắp xếp diễn biến và tài liệu trong hồ sơ', 'Organising a case chronology and its documents'],
    ['Từ tài liệu đến câu hỏi nghiên cứu', 'From source materials to a research question'],
    ['Chuẩn bị cho việc trình bày lập luận', 'Preparing a clear presentation of an argument'],
    ['Ghi chép và trao đổi trong thực hành nghề luật', 'Notes and conversations in legal practice'],
    ['Theo dõi lập luận trong một bản án', 'Following the reasoning in a judgment'],
  ]
  const labels = {
    vi: JSON.parse(readFileSync('messages/vi.json', 'utf8')).nav,
    en: JSON.parse(readFileSync('messages/en.json', 'utf8')).nav,
  }
  for (const [index, section] of SECTIONS.entries()) {
    const slug = 'journal-preview-' + section.key
    if ((await payload.find({ collection: 'articles', where: { slug: { equals: slug } }, limit: 1 })).docs.length) continue
    const categorySlug = section.hub.vi.slice(1)
    let category = (await payload.find({ collection: 'categories', where: { slug: { equals: categorySlug } }, limit: 1 })).docs[0]
    if (!category) category = await payload.create({ collection: 'categories', locale: 'vi', data: { name: labels.vi[section.navKey], slug: categorySlug, slugEn: section.hub.en.slice(1) } })
    await payload.update({ collection: 'categories', id: category.id, locale: 'en', data: { name: labels.en[section.navKey] } })
    const file = readFileSync(index === 0 ? 'public/decor/research-desk-v2.webp' : `public/decor/sec-${section.key}.webp`)
    const media = await payload.create({ collection: 'media', data: { alt: 'Local editorial preview illustration' },
      file: { data: file, name: slug + '.webp', mimetype: 'image/webp', size: file.length } })
    const article = await payload.create({ collection: 'articles', locale: 'vi', data: { _status: 'published',
      slug, title: titles[index][0], excerpt: 'Bản xem trước giao diện với nội dung minh họa, chưa được xuất bản.',
      category: category.id, author: state.authorId, featuredImage: media.id, publishedDate: `2026-10-${String(19 - index).padStart(2, '0')}T00:00:00Z`, content: content('vi'),
      footnotes: [{ body: 'Nguồn minh họa cho kiểm tra giao diện.', url: 'https://example.invalid/source' }],
    } })
    await payload.update({ collection: 'articles', id: article.id, locale: 'en', data: { _status: 'published', title: titles[index][1],
      excerpt: 'An interface preview with illustrative content, not a published legal analysis.', content: content('en'),
      footnotes: [{ body: 'Illustrative source for interface testing.', url: 'https://example.invalid/source' }],
    } })
    if (index === 0) await payload.updateGlobal({ slug: 'featured-content', data: { heroArticle: article.id } })
  }
  console.log('Prepared six bilingual articles with images, repeated headings and source notes in disposable local state.')
} finally { await disposeBindings() }
