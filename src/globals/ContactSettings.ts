import type { GlobalConfig } from 'payload'

const adminOnly = ({ req: { user } }: { req: { user: { role?: string } | null } }) => user?.role === 'admin'

export const ContactSettings: GlobalConfig = {
  slug: 'contact-settings',
  label: 'Enquiry settings',
  access: { read: adminOnly, update: adminOnly },
  fields: [
    { name: 'enabled', type: 'checkbox', defaultValue: false,
      admin: { description: 'Enable only after verification and notification delivery have been tested.' } },
    { name: 'turnstileSiteKey', type: 'text', admin: { description: 'Public widget key. Store the matching secret in the Worker, never here.' } },
    { name: 'notificationEmail', type: 'email', admin: { description: 'Approved staff mailbox. Notifications contain a private CMS link, not client details.' } },
    { name: 'previewHostnames', type: 'text', hasMany: true,
      admin: { description: 'Exact additional hostnames the verification widget may run on, such as the workers.dev address before the domain moves. Remove them once the public domain is live.' },
      validate: (value: unknown) => value == null || (Array.isArray(value) && value.every(host => typeof host === 'string' && /^[a-z0-9.-]{1,253}$/.test(host))) || 'Use hostname values without a protocol or path.' },
  ],
}
