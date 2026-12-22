import handler from './.open-next/worker.js'
import { consumeContactNotifications, dispatchContactNotifications, type ContactJob } from './src/lib/contact-delivery'

export * from './.open-next/worker.js'

export default {
  fetch: handler.fetch,
  scheduled(_event: ScheduledController, env: CloudflareEnv, ctx: ExecutionContext) {
    ctx.waitUntil(dispatchContactNotifications(env))
  },
  async queue(batch: MessageBatch<ContactJob>, env: CloudflareEnv) {
    if (['apolo-law-pro-vn-contacts-preview', 'apolo-law-pro-vn-contacts'].includes(batch.queue)) {
      await consumeContactNotifications(batch, env)
    } else {
      console.error(JSON.stringify({ event: 'unexpected_queue' }))
      batch.retryAll({ delaySeconds: 60 })
    }
  },
} satisfies ExportedHandler<CloudflareEnv, ContactJob>
