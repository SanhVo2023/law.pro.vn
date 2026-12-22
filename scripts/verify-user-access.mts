import assert from 'node:assert/strict'
import type { Payload } from 'payload'
import type { User } from '../src/payload-types.js'
import { fixture } from './worker-fixture.mjs'

const denied = (error: unknown) => !!error && typeof error === 'object' &&
  'status' in error && [403, 404].includes(Number(error.status))

export async function verifyUserAccess(payload: Payload, admin: User, existingEditor?: User) {
  // Extra name is used by the profile site's user model; other models omit it.
  const data = { email: 'editor@example.invalid', password: fixture.password, role: 'editor' as const, name: 'Local editor' }
  const editor = existingEditor || await payload.create({ collection: 'users', data })
  await assert.rejects(payload.find({ collection: 'users', overrideAccess: false }), denied)
  const visible = await payload.find({ collection: 'users', overrideAccess: false, user: editor })
  assert.deepEqual(visible.docs.map(doc => doc.id), [editor.id])
  await assert.rejects(payload.create({ collection: 'users', overrideAccess: false, user: editor,
    data: { ...data, email: 'unauthorized@example.invalid', role: 'admin' } }), denied)
  await assert.rejects(payload.update({ collection: 'users', id: admin.id, overrideAccess: false,
    user: editor, data: { email: 'hijack@example.invalid' } }), denied)
  await assert.rejects(payload.delete({ collection: 'users', id: admin.id, overrideAccess: false, user: editor }), denied)
  try {
    await payload.update({ collection: 'users', id: editor.id, overrideAccess: false, user: editor, data: { role: 'admin' } })
  } catch (error) {
    assert.ok(denied(error), 'Role rejection must be an access denial, not a database failure')
  }
  assert.equal((await payload.findByID({ collection: 'users', id: editor.id })).role, 'editor')
  const self = await payload.update({ collection: 'users', id: editor.id, overrideAccess: false,
    user: editor, data: { email: 'editor-updated@example.invalid' } })
  assert.equal(self.email, 'editor-updated@example.invalid')
  assert.equal(self.role, 'editor')
  await payload.update({ collection: 'users', id: editor.id, overrideAccess: false, user: admin, data: { role: 'admin' } })
  assert.equal((await payload.findByID({ collection: 'users', id: editor.id })).role, 'admin')
  await payload.update({ collection: 'users', id: editor.id, overrideAccess: false, user: admin,
    data: { role: 'editor', email: data.email } })
  assert.equal((await payload.findByID({ collection: 'users', id: admin.id })).email, fixture.email)
  return editor
}
