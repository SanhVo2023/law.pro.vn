import { getPayloadClient } from './payload'

/** Project only public configuration; staff destinations remain private. */
export async function publicContactSettings() {
  try {
    const payload = await getPayloadClient()
    const settings = await payload.findGlobal({ slug: 'contact-settings', overrideAccess: true, depth: 0 })
    return { enabled: !!(settings.enabled && settings.notificationEmail && settings.turnstileSiteKey), turnstileSiteKey: settings.turnstileSiteKey }
  } catch {
    return { enabled: false, turnstileSiteKey: null }
  }
}
