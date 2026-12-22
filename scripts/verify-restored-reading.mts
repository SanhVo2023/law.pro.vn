import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import LexicalContent from '../src/components/article/LexicalContent.js'

// Compare source-backed reading text, recovered markdown structure and anchors.
// Supply a private restore plan and the renderer from the reviewed Git baseline.
const [planPath, baselinePath] = process.argv.slice(2)
assert.ok(planPath && baselinePath)
const bytes = await readFile(planPath)
const plan = JSON.parse(bytes.toString('utf8')) as { tables: { name: string; rows: Record<string, unknown>[] }[] }
const { default: Baseline } = await import(pathToFileURL(path.resolve(baselinePath)).href)
let documents = 0
for (const table of plan.tables) {
  if (table.name !== 'articles_locales') continue
  for (const row of table.rows) {
    if (typeof row.content !== 'string') continue
    const data = JSON.parse(row.content)
    const props = { data, title: typeof row.title === 'string' ? row.title : undefined, contentsLabel: 'Contents' }
    assert.equal(renderToStaticMarkup(React.createElement(LexicalContent, props)),
      renderToStaticMarkup(React.createElement(Baseline, props)), 'Restored reading markup changed')
    documents++
  }
}
assert.ok(documents > 0)
console.log(JSON.stringify({ checkedAt: new Date().toISOString(), localOnly: true, documents,
  textStructureAndAnchorsUnchanged: true, sourcePlanSHA256: createHash('sha256').update(bytes).digest('hex') }))
