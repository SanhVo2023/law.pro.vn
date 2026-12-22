import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import type { PayloadRequest } from 'payload'
import { cloudflareCMSEmail, cmsForgotPassword, cmsResetURL, CMSEmailError } from '../src/lib/cms-email.js'

const directory = path.join(process.env.LOCALAPPDATA || tmpdir(), 'Apolo', 'state', 'cms-reset-' + randomUUID().slice(0, 8))
Object.assign(process.env, {
  NODE_ENV: 'production', APOLO_LOCAL_TEST: 'true', APOLO_LOCAL_STATE: directory + '/v3',
  PAYLOAD_SECRET: 'local-reset-test-secret-never-use-in-production', NEXT_PUBLIC_SITE_URL: 'http://localhost:8886',
  APOLO_ENVIRONMENT: 'preview', CLOUDFLARE_REMOTE: 'false', CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false',
  WRANGLER_SEND_METRICS: 'false', REVALIDATE_SECRET: '',
})
const { getBindings, disposeBindings } = await import('../src/lib/cloudflare.js')
const evidence: string[] = []
async function check(name: string, run: () => Promise<void>) {
  await run()
  evidence.push(name)
  console.log('PASS: ' + name)
}
try {
  const { getPayload, createLocalReq } = await import('payload')
  const { default: rawConfig } = await import('../src/payload.config.js')
  const config = await rawConfig
  const installed = await config.email
  assert.equal(typeof installed, 'function')
  type Mail = Parameters<SendEmail['send']>[0]
  const deliveries: Mail[] = []
  let failProvider = false
  const binding = { send: async (message: Mail) => {
    if (failProvider) throw new Error('private-provider-data reset-token recipient@example.invalid')
    deliveries.push(message)
    return { messageId: 'simulated-local-' + deliveries.length }
  } } as Pick<SendEmail, 'send'>
  const adapter = cloudflareCMSEmail({ binding, from: 'cms@example.invalid', name: 'Local CMS' })
  config.email = adapter
  const payload = await getPayload({ config })
  const env = await getBindings()
  const { migrations } = await import('../src/migrations/index.js')
  const migrationArgs = { db: payload.db.drizzle, payload, req: await createLocalReq({}, payload) }
  for (const migration of migrations) await migration.up(migrationArgs)
  const password = 'local-reset-old-password-never-use-in-production'
  const nextPassword = 'local-reset-new-password-never-use-in-production'
  const user = await payload.create({ collection: 'users', data: {
    email: 'recovery@example.invalid', password, role: 'editor', ...{ name: 'Local recovery account' },
  } })
  const oldLogin = await payload.login({ collection: 'users', data: { email: user.email, password } })
  const reset = () => payload.forgotPassword({ collection: 'users', data: { email: user.email },
    req: { headers: new Headers({ host: 'untrusted.example' }), url: 'https://untrusted.example/api/users/forgot-password' } })
  const release = () => env.D1.prepare('UPDATE users SET reset_password_requested_at = NULL WHERE id = ?').bind(user.id).run()
  const record = () => env.D1.prepare('SELECT reset_password_token, reset_password_expiration, reset_password_requested_at FROM users WHERE id = ?').bind(user.id).first<{ reset_password_token: string; reset_password_expiration: string; reset_password_requested_at: string | null }>()
  let token: string | null | undefined

  await check('all migrations apply; configured CMS transport has no console fallback', async () => {
    const transport = installed!({ payload })
    assert.equal(transport.name, 'cloudflare-cms')
    await assert.rejects(transport.sendEmail({ to: user.email, subject: 'Local check', text: 'Not sent' }), CMSEmailError)
  })
  await check('native forgot-password sends one trusted, expiring HTML and plain-text link', async () => {
    token = await reset()
    assert.match(token || '', /^[a-f0-9]{40}$/)
    assert.equal(deliveries.length, 1)
    const mail = deliveries[0] as { from: { email: string }; to: string; html: string; text: string; subject: string }
    assert.equal(mail.from.email, 'cms@example.invalid')
    assert.equal(mail.to, user.email)
    assert.ok(mail.html.includes('http://localhost:8886/admin/reset/' + token))
    assert.ok(mail.text.includes('http://localhost:8886/admin/reset/' + token))
    assert.ok(mail.html.includes('30 minutes'))
    assert.ok(!mail.html.includes('untrusted.example'))
    assert.ok(!mail.text.includes('<main'))
    const saved = await record()
    const remaining = Date.parse(saved!.reset_password_expiration) - Date.now()
    assert.ok(remaining > 29 * 60 * 1000 && remaining <= 30 * 60 * 1000)
  })
  await check('unknown accounts and rapid repeats do not send or invalidate the current link', async () => {
    assert.equal(await payload.forgotPassword({ collection: 'users', data: { email: 'unknown@example.invalid' } }), null)
    assert.equal(await reset(), null)
    assert.equal(deliveries.length, 1)
    assert.equal((await record())!.reset_password_token, token)
  })
  await check('reset changes the password, preserves role, revokes old sessions and rejects reuse', async () => {
    const changed = await payload.resetPassword({ collection: 'users', overrideAccess: false, data: { token: token!, password: nextPassword } })
    assert.equal(changed.user.role, 'editor')
    await assert.rejects(payload.login({ collection: 'users', data: { email: user.email, password } }))
    assert.ok((await payload.login({ collection: 'users', data: { email: user.email, password: nextPassword } })).token)
    const auth = await payload.auth({ headers: new Headers({ Authorization: 'JWT ' + oldLogin.token }) })
    assert.equal(auth.user, null)
    await assert.rejects(payload.resetPassword({ collection: 'users', overrideAccess: false, data: { token: token!, password } }))
  })
  await check('expired links are rejected without changing the working password', async () => {
    await release()
    const expired = await reset()
    await env.D1.prepare("UPDATE users SET reset_password_expiration = '2000-01-01T00:00:00.000Z' WHERE id = ?").bind(user.id).run()
    await assert.rejects(payload.resetPassword({ collection: 'users', overrideAccess: false, data: { token: expired!, password } }))
    assert.ok((await payload.login({ collection: 'users', data: { email: user.email, password: nextPassword } })).token)
  })
  await check('a fresh reset request supersedes an earlier unused link', async () => {
    await release()
    const earlier = await reset()
    await release()
    const latest = await reset()
    assert.notEqual(earlier, latest)
    await assert.rejects(payload.resetPassword({ collection: 'users', overrideAccess: false, data: { token: earlier!, password } }))
    assert.equal((await payload.resetPassword({ collection: 'users', overrideAccess: false, data: { token: latest!, password: nextPassword } })).user.id, user.id)
  })
  await check('provider failure is sanitized and releases the retry interval', async () => {
    await release()
    failProvider = true
    await assert.rejects(reset(), error => error instanceof CMSEmailError && !String(error).includes('private-provider-data'))
    assert.equal((await record())!.reset_password_requested_at, null)
    assert.ok((await payload.login({ collection: 'users', data: { email: user.email, password: nextPassword } })).token)
    failProvider = false
    const recovered = await reset()
    assert.match(recovered || '', /^[a-f0-9]{40}$/)
    assert.equal((await payload.resetPassword({ collection: 'users', overrideAccess: false, data: { token: recovered!, password: nextPassword } })).user.role, 'editor')
  })
  await check('missing configuration and unsupported messages fail before provider calls', async () => {
    const send = adapter({ payload }).sendEmail
    const before = deliveries.length
    const base = { to: user.email, subject: 'Local check', text: 'Local body' }
    for (const message of [
      { ...base, to: ['one@example.invalid', 'two@example.invalid'] },
      { ...base, subject: 'Injected\r\nHeader' }, { ...base, text: 'x'.repeat(32769) },
      { ...base, attachments: [{ filename: 'secret.txt', content: 'No attachments' }] },
      { ...base, bcc: 'other@example.invalid' }, { ...base, to: 'bad@example.invalid\r\nBcc: recipient' },
    ]) await assert.rejects(send(message), CMSEmailError)
    await assert.rejects(cloudflareCMSEmail({ from: '', binding, name: 'Local CMS' })({ payload }).sendEmail(base), CMSEmailError)
    await assert.rejects(cloudflareCMSEmail({ from: 'cms@example.invalid', name: 'Local CMS' })({ payload }).sendEmail(base), CMSEmailError)
    assert.equal(deliveries.length, before)
  })
  await check('provider success requires a receipt and cannot expose raw failure details', async () => {
    const empty = { send: async () => ({}) } as unknown as Pick<SendEmail, 'send'>
    await assert.rejects(cloudflareCMSEmail({ binding: empty, from: 'cms@example.invalid', name: 'Local CMS' })({ payload })
      .sendEmail({ to: user.email, subject: 'Local', text: 'Local' }), CMSEmailError)
  })
  await check('reset templates reject unsafe origins/tokens and escape site names', async () => {
    const req = { payload: { config: { serverURL: 'https://cms.example.invalid', routes: { admin: '/admin' }, admin: { routes: { reset: '/reset' } } } } } as unknown as PayloadRequest
    const safeToken = 'a'.repeat(40)
    assert.equal(cmsResetURL(req, safeToken), 'https://cms.example.invalid/admin/reset/' + safeToken)
    const options = cmsForgotPassword('<script>brand</script>')
    const html = await options.generateEmailHTML!({ req, token: safeToken })
    assert.ok(!html.includes('<script>brand'))
    for (const origin of ['http://cms.example.invalid', 'https://user:password@cms.example.invalid', 'https://cms.example.invalid/path', 'https://cms.example.invalid?redirect=evil']) {
      req.payload.config.serverURL = origin
      assert.throws(() => cmsResetURL(req, safeToken), CMSEmailError)
    }
    assert.throws(() => cmsResetURL(undefined, safeToken), CMSEmailError)
    assert.throws(() => cmsResetURL(req, 'invalid-token'), CMSEmailError)
  })
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'cms-reset-evidence.json'), JSON.stringify({
    checkedAt: new Date().toISOString(), application: payload.config.serverURL, passed: evidence.length, checks: evidence,
    localOnly: true, transport: 'simulated Cloudflare binding', realEmailsSent: 0,
  }, null, 2))
  console.log('Reset evidence: ' + directory)
} finally { await disposeBindings() }
