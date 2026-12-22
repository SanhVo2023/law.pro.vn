// Release step for a restored database. Run with Payload's CLI against a
// deliberately selected local state (APOLO_LOCAL_STATE) before loading it into D1.
// Publishes the restored articles that were public on the previous host. Content is
// not rewritten; QA and acceptance records stay private. Default is a read-only plan.
if (process.argv.slice(2).some(arg => arg !== '--apply')) throw new Error('Usage: payload run scripts/publish-restored-articles.mts [-- --apply]')
const apply = process.argv.includes('--apply')
const excluded = /^(qa-test-|local-restored-)/
const { getPayload } = await import('payload')
const { default: config } = await import('../src/payload.config.js')
const { disposeBindings } = await import('../src/lib/cloudflare.js')
try {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'articles', draft: true, overrideAccess: true, depth: 0, limit: 500, pagination: false, sort: 'id' })
  const report: Record<string, unknown>[] = []
  for (const doc of docs) {
    if (excluded.test(doc.slug)) { report.push({ id: doc.id, slug: doc.slug, action: 'left-' + doc._status }); continue }
    if (doc._status === 'published') { report.push({ id: doc.id, slug: doc.slug, action: 'already-published' }); continue }
    if (apply) {
      try {
        await payload.update({ collection: 'articles', id: doc.id, overrideAccess: true, depth: 0, data: { _status: 'published' } })
      } catch (error) {
        report.push({ id: doc.id, slug: doc.slug, action: 'failed', reason: error instanceof Error ? error.message : String(error) })
        continue
      }
    }
    report.push({ id: doc.id, slug: doc.slug, action: apply ? 'published' : 'publish' })
  }
  const count = (action: string) => report.filter(item => item.action === action).length
  console.log(JSON.stringify(report))
  console.log(JSON.stringify({ total: docs.length, publish: count('publish'), published: count('published'), failed: count('failed') }))
} finally { await disposeBindings() }
