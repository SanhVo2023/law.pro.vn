import assert from 'node:assert/strict'

export async function verifyPublicationWorker({ request, headers, state, marker }) {
  const json = async (route, method, data) => {
    const response = await request(route, { method, headers, body: JSON.stringify(data) })
    assert.ok(response.ok, `${method} ${route}: ${response.status} ${response.ok ? '' : await response.text()}`)
    return response.json()
  }
  for (const draft of [false, true]) {
    const response = await request(`/api/articles?draft=${draft}&locale=en&depth=3&limit=100`)
    assert.equal(response.status, 200)
    const result = await response.json()
    assert.ok(result.docs.every(doc => doc._status === 'published'))
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE/)
    for (const id of [900, state.publicationAccess.privateId]) {
      assert.ok([401, 403, 404].includes((await request(`/api/articles/${id}?draft=${draft}`)).status))
    }
  }
  assert.ok([401, 403].includes((await request('/api/articles/versions')).status))
  assert.equal((await request('/api/articles/versions', { headers })).status, 200)
  assert.doesNotMatch(await (await request('/api/globals/featured-content?depth=3')).text(), /PRIVATE/)
  assert.ok([401, 403, 404].includes((await request('/api/comments/900')).status))
  assert.equal((await request('/en/evidence-assessment-vietnam/published-local')).status, 404, 'Wrong-section URL must not expose a duplicate article')

  for (const locale of ['vi', 'en']) {
    for (const path of [locale === 'vi' ? '/chien-luoc-ho-so' : '/litigation-strategy-vietnam', locale === 'vi' ? '/tac-gia/archive-author' : '/authors/archive-author']) {
      const isAuthor = path.includes('archive-author')
      const field = isAuthor ? 'author' : 'category'
      const id = isAuthor ? state.publicationAccess.archiveAuthorId : state.publicationAccess.archiveCategoryId
      const records = await (await request(`/api/articles?where[${field}][equals]=${id}&depth=0&limit=100`)).json()
      assert.equal(records.docs.filter(doc => doc.slug.startsWith('archive-check-')).length, 13)
      const slugs = new Set(records.docs.map(doc => doc.slug))
      assert.ok(records.totalDocs > 12 && records.totalDocs < 24)
      const routes = [`/${locale}${path}`, `/${locale}${path}?page=2`, `/${locale}${path}?page=999`, `/${locale}${path}?page=bad`]
      for (const [index, route] of routes.entries()) {
        const response = await request(route)
        assert.equal(response.status, 200, route)
        const html = await response.text()
        const links = new Set([...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]).filter(href => slugs.has(href.split('/').at(-1))))
        assert.equal(links.size, index === 1 || index === 2 ? records.totalDocs - 12 : 12, route)
        assert.doesNotMatch(html, /PRIVATE archive/)
        assert.match(html, /class="archive-pagination"/)
      }
    }
  }

  const slug = 'lifecycle-' + marker
  const alias = 'lifecycle-en-' + marker
  const privateTitle = 'PRIVATE lifecycle ' + marker
  const approved = 'Approved lifecycle ' + marker
  const revision = 'PRIVATE revision ' + marker
  const { doc } = await json('/api/articles?locale=vi', 'POST', {
    slug, slugEn: alias, title: privateTitle, category: state.categoryId, author: state.authorId,
    publishedDate: '2026-10-19T00:00:00Z',
  })
  try {
    await json(`/api/articles/${doc.id}?locale=en`, 'PATCH', { title: privateTitle + ' English', _status: 'draft' })
    const routes = ['/vi/thuc-tien-xet-xu/' + slug, '/en/court-practice-vietnam/' + slug, '/en/court-practice-vietnam/' + alias]
    const listings = ['/vi', '/en', '/vi/thuc-tien-xet-xu', '/en/court-practice-vietnam', '/vi/tac-gia/local-author', '/en/authors/local-author', '/sitemap.xml']
    const hidden = async () => {
      for (const route of routes) assert.equal((await request(route)).status, 404, route)
      for (const route of listings) assert.ok(!(await (await request(route)).text()).includes(slug), route + ' must omit private/withdrawn URLs')
    }
    await json('/api/globals/featured-content', 'POST', { heroArticle: doc.id })
    await hidden()
    await json(`/api/articles/${doc.id}?locale=vi`, 'PATCH', { title: approved + ' Vietnamese', _status: 'published' })
    await json(`/api/articles/${doc.id}?locale=en`, 'PATCH', { title: approved + ' English', _status: 'published' })
    for (const route of routes.slice(0, 2)) {
      const response = await request(route)
      assert.equal(response.status, 200)
      assert.ok((await response.text()).includes(approved))
    }
    // Check the legacy English alias without following its canonical redirect.
    const aliasResponse = await request(routes[2], { redirect: 'manual' })
    assert.equal(aliasResponse.status, 308)
    assert.ok(aliasResponse.headers.get('location').endsWith(routes[1]))
    for (const route of listings) assert.ok((await (await request(route)).text()).includes(slug), route)
    await json(`/api/articles/${doc.id}?locale=en&draft=true`, 'PATCH', { title: revision, _status: 'draft' })
    assert.ok((await (await request(routes[1])).text()).includes(approved + ' English'))
    assert.ok(!(await (await request('/en')).text()).includes(revision))
    const staff = await request(`/api/articles/${doc.id}?locale=en&draft=true`, { headers })
    assert.equal((await staff.json()).title, revision)
    const publicDraftQuery = await request(`/api/articles/${doc.id}?locale=en&draft=true`)
    if (publicDraftQuery.ok) assert.ok(!(await publicDraftQuery.text()).includes(revision))

    const { doc: comment } = await json('/api/comments', 'POST', { article: doc.id, authorName: 'Local reviewer', content: 'Lifecycle comment', approved: true })
    assert.equal((await request('/api/comments/' + comment.id)).status, 200)
    await json(`/api/articles/${doc.id}`, 'PATCH', { _status: 'draft' })
    await hidden()
    assert.ok([401, 403, 404].includes((await request('/api/comments/' + comment.id)).status))
    const deniedComment = await request('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ article: doc.id, authorName: 'Anonymous', content: 'Cannot post to withdrawn article' }) })
    assert.ok([401, 403].includes(deniedComment.status))
    await json(`/api/articles/${doc.id}?locale=en`, 'PATCH', { title: approved + ' Revised', _status: 'published' })
    assert.ok((await (await request(routes[1])).text()).includes(approved + ' Revised'))
    assert.equal((await request('/api/comments/' + comment.id)).status, 200)
    await json('/api/comments/' + comment.id, 'DELETE')
    await json('/api/articles/' + doc.id, 'DELETE')
    await hidden()
    console.log('PASS: REST draft/version privacy, featured fallback, category URLs, bilingual archive pagination, publish/revise/withdraw/republish/delete and comment withdrawal')
  } finally {
    // Own disposable record only; also clean up when an assertion fails.
    const comments = await (await request(`/api/comments?where[article][equals]=${doc.id}&limit=100`, { headers })).json()
    for (const comment of comments.docs || []) await request('/api/comments/' + comment.id, { method: 'DELETE', headers })
    await request('/api/articles/' + doc.id, { method: 'DELETE', headers })
  }
}
