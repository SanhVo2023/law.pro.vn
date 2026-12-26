import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const envIndex = args.indexOf('--env')
const environment = envIndex < 0 ? process.env.CLOUDFLARE_ENV : args[envIndex + 1]
if (envIndex >= 0 && !environment) throw new Error('--env requires a value')
if (environment && environment !== 'production') throw new Error('Supported environments: default preview or production')
if (environment === 'production') {
  // OpenNext embeds every supported .env mode in its server bundle.
  const privateFiles = ['.env', '.env.local', '.dev.vars', '.dev.vars.production',
    ...['production', 'development', 'test'].flatMap((mode) => ['.env.' + mode, '.env.' + mode + '.local'])]
    .filter((name) => existsSync(path.join(root, name)))
  if (privateFiles.length) {
    throw new Error('Build production from a clean checkout without local environment files: ' + privateFiles.join(', ') + '. Supply secrets through owner-managed bindings.')
  }
}
// Payload 3.93+ hashes with auth.passwordHashIterations (100000 in payload.config.ts); the old
// node_modules patch is gone. The bundle check below makes sure the Worker carries that setting.
const config = JSON.parse(readFileSync(path.join(root, 'wrangler.jsonc'), 'utf8'))
const vars = environment ? config.env[environment].vars : config.vars
const env = { ...process.env, ...vars, CLOUDFLARE_REMOTE: 'false', CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false' }
if (!environment && process.env.NEXT_PUBLIC_SITE_URL) env.NEXT_PUBLIC_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL
const adapterDir = path.join(root, 'node_modules/@opennextjs/cloudflare')
const adapter = JSON.parse(readFileSync(path.join(adapterDir, 'package.json'), 'utf8'))
const command = path.join(adapterDir, adapter.bin['opennextjs-cloudflare'])
const result = spawnSync(process.execPath, [command, 'build', ...(environment ? ['--env', environment] : [])], {
  cwd: root, env, stdio: 'inherit',
})
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)
// CI (Workers Builds) runs this too: Workers rejects PBKDF2 above 100,000 iterations.
{
  const handler = path.join(root, '.open-next/server-functions/default/handler.mjs')
  const bundle = readFileSync(handler, 'utf8')
  if (!/passwordHashIterations:\s*(1e5|100000)/.test(bundle) || !bundle.includes('pbkdf2-sha256-100k-v1:')) {
    console.error('Build stopped: the Worker bundle does not set Payload auth.passwordHashIterations to 100000.')
    process.exit(5)
  }
  console.log('PBKDF2 bundle check: OK (passwordHashIterations 100000)')
}
process.exit(0)
