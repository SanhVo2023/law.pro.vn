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
// Cloudflare Workers rejects PBKDF2 above 100,000 iterations, while Payload hashes new passwords
// with 600,000. Without this, creating users and changing or resetting passwords fails on the Worker.
// Applied to the installed package before every Cloudflare build; stops the build if Payload changes shape.
{
  const hashFile = path.join(root, 'node_modules/payload/dist/auth/strategies/local/generatePasswordSaltHash.js')
  const source = readFileSync(hashFile, 'utf8')
  const stock = 'const currentPasswordHashIterations = 600000;'
  const patched = 'const currentPasswordHashIterations = 100000;'
  if (source.includes(stock)) writeFileSync(hashFile, source.replace(stock, patched))
  else if (!source.includes(patched)) throw new Error('Payload password hashing changed: review the Workers PBKDF2 patch in scripts/build-cloudflare.mjs')
  // webpack treats node_modules as unchanged and would keep compiling the old value from its cache.
  const marker = path.join(root, '.next/cache/payload-pbkdf2-100000')
  if (!existsSync(marker)) {
    rmSync(path.join(root, '.next/cache/webpack'), { recursive: true, force: true })
    mkdirSync(path.dirname(marker), { recursive: true })
    writeFileSync(marker, '')
  }
}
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
process.exit(result.status ?? 1)
