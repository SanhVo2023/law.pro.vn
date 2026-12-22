import type { CollectionConfig, Where } from 'payload'

export const Comments: CollectionConfig = {
  slug: 'comments',
  admin: {
    useAsTitle: 'authorName',
    defaultColumns: ['authorName', 'article', 'approved', 'publishedDate'],
  },
  access: {
    read: ({ req }) => {
      if (req.user) return true
      const where: Where = { and: [{ approved: { equals: true } }, { 'article._status': { equals: 'published' } }] }
      return where
    },
    // No public comment form exists, and the privacy policy says the site collects no
    // personal data through forms: only signed-in staff may add comments (24/11/2026).
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    { name: 'article', type: 'relationship', relationTo: 'articles', required: true },
    { name: 'authorName', type: 'text', required: true },
    { name: 'authorEmail', type: 'email', access: { read: ({ req }) => Boolean(req.user) } },
    { name: 'content', type: 'textarea', required: true },
    {
      name: 'approved', type: 'checkbox', defaultValue: false,
      access: {
        create: ({ req }) => Boolean(req.user),
        update: ({ req }) => Boolean(req.user),
      },
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedDate',
      type: 'date',
      defaultValue: () => new Date().toISOString(),
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
