import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fixture } from './worker-fixture.mjs'
import { verifyPublicationWorker } from './verify-publication-worker.mjs'

const base = new URL(process.argv[2] || 'http://127.0.0.1:8881')
assert.ok(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Only local fixtures are supported')
const stateDirectory = path.resolve(process.argv[3] || '')
assert.ok(stateDirectory.startsWith(path.resolve('.wrangler/integration') + path.sep), 'Pass the isolated fixture state directory')
const state = JSON.parse(readFileSync(path.join(stateDirectory, 'fixture.json'), 'utf8'))
const request = (route, options = {}) => fetch(new URL(route, base), { redirect: 'error', ...options, signal: AbortSignal.timeout(120000) })

for (const [route, lang, content] of [
  ['/vi', 'vi', null], ['/en', 'en', null],
  ['/vi/tac-gia', 'vi', 'Local author'], ['/en/authors', 'en', 'Local author'],
  ['/vi/thuc-tien-xet-xu/published-local', 'vi', 'Nội dung phân tích tiếng Việt.'],
  ['/en/court-practice-vietnam/published-local', 'en', 'Local English analysis body.'],
  ['/vi/tac-gia/local-author', 'vi', 'Local author'], ['/en/authors/local-author', 'en', 'Local author'],
]) {
  const response = await request(route)
  assert.equal(response.status, 200, route)
  const html = await response.text()
  assert.ok(html.includes('lang="' + lang + '"'), route)
  assert.match(html, /name="robots" content="noindex/)
  if (content) assert.ok(html.includes(content), route)
}
assert.equal((await request('/en/court-practice-vietnam/nonexistent-local')).status, 404)
assert.match(await (await request('/robots.txt')).text(), /Disallow: \/\s/)
const sitemap = await request('/sitemap.xml')
assert.equal(sitemap.status, 200)
assert.match(await sitemap.text(), /published-local/)
assert.equal((await request('/admin/login')).status, 200)
for (const route of ['/api/users', '/api/newsletter-subscribers']) {
  assert.ok([401, 403].includes((await request(route)).status), route)
}

const mediaResponse = await request('/api/media/' + state.mediaId + '?locale=en')
assert.equal(mediaResponse.status, 200)
const media = await mediaResponse.json()
assert.equal(media.alt, 'Local English image')
assert.equal(new URL(media.url).origin, base.origin)
for (const filename of ['local-original.png', 'local-legacy-og.png']) {
  const response = await request('/api/media/file/' + filename)
  assert.equal(response.status, 200)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), Buffer.from(fixture.png, 'base64'))
}
const optimized = await request('/_next/image?url=' + encodeURIComponent(media.url) + '&w=64&q=75')
assert.equal(optimized.status, 200)
assert.match(optimized.headers.get('content-type') || '', /^image\//)

const publicComment = await request('/api/comments/' + state.commentId)
assert.equal(publicComment.status, 200)
assert.ok(!(await publicComment.json()).authorEmail)
const marker = randomUUID()
const commentResponse = await request('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ article: state.articleId, authorName: 'Local browserless reviewer',
    authorEmail: 'comment-' + marker + '@example.invalid', content: marker, approved: true }) })
assert.equal(commentResponse.status, 201)
const comment = (await commentResponse.json()).doc
assert.notEqual(comment.approved, true)
assert.ok([401, 403, 404].includes((await request('/api/comments/' + comment.id)).status))

const login = await request('/api/users/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: fixture.email, password: fixture.password }) })
assert.equal(login.status, 200)
const { token } = await login.json()
assert.ok(token)
const headers = { Authorization: 'JWT ' + token, 'Content-Type': 'application/json' }
const privateComment = await request('/api/comments/' + comment.id, { headers })
assert.equal(privateComment.status, 200)
assert.equal((await privateComment.json()).authorEmail, 'comment-' + marker + '@example.invalid')
const changedTitle = 'Updated English analysis ' + marker
const edit = await request('/api/articles/' + state.articleId + '?locale=en', { method: 'PATCH', headers,
  body: JSON.stringify({ title: changedTitle, _status: 'published' }) })
assert.equal(edit.status, 200)
let updated = false
for (let attempt = 0; attempt < 10; attempt++) {
  const response = await request('/en/court-practice-vietnam/published-local')
  assert.equal(response.status, 200)
  if ((await response.text()).includes(changedTitle)) { updated = true; break }
  await new Promise(resolve => setTimeout(resolve, 300))
}
assert.ok(updated, 'CMS edits must invalidate the English article cache')
assert.ok((await (await request('/vi/thuc-tien-xet-xu/published-local')).text()).includes('Bài phân tích thử nghiệm'))
console.log('PASS: bilingual Worker routes, preview SEO, R2 media, private subscribers, comment moderation/privacy, and editorial cache updates')
await verifyPublicationWorker({ request, headers, state, marker })
