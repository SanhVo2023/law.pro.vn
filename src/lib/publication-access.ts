import type { Access } from 'payload'

export const publicationStaff: Access = ({ req: { user } }) =>
  user?.role === 'admin' || user?.role === 'editor'

export const publishedOrStaff: Access = args => {
  if (publicationStaff(args)) return true
  return { _status: { equals: 'published' } }
}
