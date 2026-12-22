import { revalidatePath } from 'next/cache'
import type { CollectionConfig, GlobalConfig } from 'payload'

function revalidatePublicContent() {
  if (process.env.APOLO_LOCAL_TEST === 'true') return
  try {
    // Include /vi and /en internal routes, navigation, relations, and old slugs.
    revalidatePath('/', 'layout')
  } catch {
    console.error('[revalidate] Public cache invalidation failed; retry before publication.')
  }
}

export function withCollectionRevalidation(collection: CollectionConfig): CollectionConfig {
  return {
    ...collection,
    hooks: {
      ...collection.hooks,
      afterChange: [...(collection.hooks?.afterChange || []), ({ doc }) => {
        revalidatePublicContent()
        return doc
      }],
      afterDelete: [...(collection.hooks?.afterDelete || []), ({ doc }) => {
        revalidatePublicContent()
        return doc
      }],
    },
  }
}

export function withGlobalRevalidation(global: GlobalConfig): GlobalConfig {
  return {
    ...global,
    hooks: {
      ...global.hooks,
      afterChange: [...(global.hooks?.afterChange || []), ({ doc }) => {
        revalidatePublicContent()
        return doc
      }],
    },
  }
}
