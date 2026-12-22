import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'

const base = new URL(process.argv[2] || 'http://localhost:8886')
assert.ok(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname), 'Disposable local Worker only')
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'))
assert.ok(config.send_email.some(item => item.name === 'EMAIL' && item.remote === false), 'Keep local email capture; never proxy these tests to real delivery')
const json = { 'Content-Type': 'application/json' }
const request = (route, options = {}) => fetch(new URL(route, base), { ...options, signal: AbortSignal.timeout(60000) })
const post = (route, body) => request(route, { method: 'POST', headers: json, body: JSON.stringify(body) })
const email = 'recovery@example.invalid'
const password = 'local-reset-new-password-never-use-in-production'
const newPassword = 'local-worker-reset-password-never-use-in-production'
const login = await post('/api/users/login', { email, password })
assert.equal(login.status, 200)
const oldSession = (await login.json()).token
assert.ok(oldSession)
const unknown = await post('/api/users/forgot-password', { email: 'unknown@example.invalid' })
assert.equal(unknown.status, 200)
const generic = await unknown.json()
const forgot = await post('/api/users/forgot-password', { email })
assert.equal(forgot.status, 200)
assert.deepEqual(await forgot.json(), generic)
assert.equal('token' in generic, false)
const mailbox = '/cdn-cgi/local/explorer/api/local/email/sending?worker=' + encodeURIComponent(config.name)
const inbox = async () => {
  const response = await request(mailbox)
  assert.equal(response.status, 200)
  const data = await response.json()
  return data.result.filter(mail => mail.to.includes(email))
}
let messages = []
for (let attempt = 0; attempt < 20; attempt++) {
  messages = await inbox()
  if (messages.length) break
  await new Promise(resolve => setTimeout(resolve, 500))
}
assert.ok(messages.length > 0, 'Local Email binding captured the reset message')
messages.sort((a,b) => Date.parse(b.sentAt) - Date.parse(a.sentAt))
const latest = messages[0]
assert.ok(Date.now() - Date.parse(latest.sentAt) < 120000, 'Use a fresh local reset capture')
const detailResponse = await request(mailbox + '&email_id=' + encodeURIComponent(latest.messageId))
assert.equal(detailResponse.status, 200)
const mail = (await detailResponse.json()).result
assert.ok(mail.from.includes('cms@example.invalid'))
assert.deepEqual(mail.to, [email])
assert.ok(mail.text.includes('30 minutes') && mail.html.includes('30 minutes'))
const match = mail.html.match(/href="([^"]+\/admin\/reset\/([a-f0-9]{40}))"/)
assert.ok(match, 'The captured email has a native reset link')
const resetURL = new URL(match[1].replaceAll('&amp;', '&'))
assert.equal(resetURL.origin, base.origin)
assert.ok(mail.text.includes(resetURL.href))
const resetPage = await request(resetURL.pathname)
assert.equal(resetPage.status, 200)
const resetHTML = await resetPage.text()
assert.ok(resetHTML.includes('Reset Password') && resetHTML.includes('noindex'), 'Native reset shell is private; browser acceptance checks hydrated controls')
const repeat = await post('/api/users/forgot-password', { email })
assert.equal(repeat.status, 200)
assert.deepEqual(await repeat.json(), generic)
assert.equal((await inbox()).length, messages.length, 'Rapid repeat must not send a second email')
const reset = await post('/api/users/reset-password', { token: match[2], password: newPassword })
assert.equal(reset.status, 200)
const changed = await reset.json()
assert.equal(changed.user.role, 'editor')
assert.ok(changed.token)
const oldUser = await (await request('/api/users/me', { headers: { Authorization: 'JWT ' + oldSession } })).json()
assert.equal(oldUser.user, null)
assert.ok([400,401,403].includes((await post('/api/users/login', { email, password })).status))
assert.equal((await post('/api/users/login', { email, password: newPassword })).status, 200)
assert.equal((await post('/api/users/reset-password', { token: match[2], password })).status, 403)
const evidence = {
  checkedAt: new Date().toISOString(), worker: config.name, url: base.href,
  buildId: readFileSync('.next/BUILD_ID','utf8').trim(), transport: 'actual local workerd Email binding; no remote delivery',
  passed: ['native forgot-password response hides account existence and reset token', 'local Email binding captures HTML and text with configured origin',
    'rapid repeated request sends no duplicate', 'native reset page renders', 'password changes and role remains editor',
    'old sessions and passwords stop working', 'reset token reuse is rejected'],
  realEmailsSent: 0,
}
const directory = path.join(process.env.LOCALAPPDATA || tmpdir(), 'Apolo', 'state')
mkdirSync(directory, { recursive: true })
writeFileSync(path.join(directory, config.name + '-cms-reset-worker.json'), JSON.stringify(evidence, null, 2))
console.log('PASS: native Worker recovery -> local Email capture -> reset, role retention, session revocation and replay rejection')
console.log('Worker: ' + config.name + '; no real email sent')
