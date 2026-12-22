import { getCloudflareContext } from '@opennextjs/cloudflare'

// Payload CLI runs outside Next. Always simulate bindings locally unless an
// owner-run migration explicitly selects a remote environment.
const isPayloadCLI = process.argv.some((arg) => /[\\/]payload[\\/]bin\.js$/.test(arg))
let disposeLocalBindings: (() => Promise<void>) | undefined
let localBindings: Promise<CloudflareEnv> | undefined

export async function getBindings(): Promise<CloudflareEnv> {
  if (isPayloadCLI || process.env.APOLO_LOCAL_TEST === 'true') {
    return localBindings ??= createLocalBindings()
  }
  const context = await getCloudflareContext({ async: true })
  return context.env
}

async function createLocalBindings(): Promise<CloudflareEnv> {
  const { getPlatformProxy } = await import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`)
  const proxy = await getPlatformProxy({
    envFiles: [],
    environment: process.env.CLOUDFLARE_ENV,
    remoteBindings: process.env.APOLO_LOCAL_TEST === 'true' ? false : process.env.CLOUDFLARE_REMOTE === 'true',
    persist: { path: process.env.APOLO_LOCAL_STATE || '.wrangler/state/v3' },
  })
  disposeLocalBindings = proxy.dispose
  return proxy.env as CloudflareEnv
}

export async function disposeBindings() {
  await disposeLocalBindings?.()
  localBindings = undefined
  disposeLocalBindings = undefined
}
