import { ValidationError, type CollectionConfig } from 'payload'
import { CONTACT_DOMAIN } from '@/lib/intake'

export const ContactSubmissions: CollectionConfig = {
  slug: 'contact-submissions',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'matterType', 'status', 'notificationStatus', 'submittedAt'],
  },
  access: {
    create: ({ req: { user } }) => user?.role === 'admin',
    read: ({ req: { user } }) => {
      return user?.role === 'admin'
    },
    update: ({ req: { user } }) => {
      return user?.role === 'admin'
    },
    delete: ({ req: { user } }) => {
      return user?.role === 'admin'
    },
  },
  hooks: {
    beforeValidate: [async ({ data, originalDoc, req }) => {
      if (!data) return data
      // Browser/API clients cannot set receipts, routing snapshots or delivery state.
      if (!req.context.verifiedIntake) {
        for (const key of ['requestId', 'requestHash', 'notificationEmail', 'notificationDomain',
          'notificationStatus', 'notificationAttempts', 'notificationDueAt', 'notificationLease',
          'notificationLeaseUntil', 'notificationMessageId', 'notificationAcceptedAt', 'notificationFailure']) {
          // Omit these columns on ordinary updates. Writing an old snapshot
          // could overwrite a delivery that completed while an admin saved.
          if (originalDoc) delete data[key]
          else data[key] = key === 'notificationStatus' ? 'not_requested' : key === 'notificationAttempts' ? 0 : null
        }
      }
      if (data.retryNotification === true) {
        if (req.user?.role !== 'admin' || originalDoc?.notificationStatus !== 'failed' || !originalDoc.notificationEmail) {
          throw new ValidationError({ errors: [{ path: 'retryNotification', message: 'Only an administrator can retry a failed notification with a saved destination.' }] })
        }
        const settings = await req.payload.findGlobal({ slug: 'contact-settings', depth: 0, overrideAccess: false, req })
        if (!settings.enabled || !settings.notificationEmail) {
          throw new ValidationError({ errors: [{ path: 'retryNotification', message: 'Configure the site notification destination before retrying.' }] })
        }
        Object.assign(data, { notificationStatus: 'pending', notificationAttempts: 0,
          notificationDueAt: new Date().toISOString(), notificationLease: null,
          notificationLeaseUntil: null, notificationFailure: null,
          notificationEmail: settings.notificationEmail, notificationDomain: CONTACT_DOMAIN })
      }
      delete data.retryNotification
      const contact = { ...originalDoc, ...data }
      const email = typeof contact.email === 'string' ? contact.email.trim() : ''
      const phone = typeof contact.phone === 'string' ? contact.phone.trim() : ''
      if (!email && !phone) {
        throw new ValidationError({ errors: [{ path: 'email', message: 'Provide an email address or phone number.' }] })
      }
      return data
    }],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'email',
      type: 'email',
      required: true,
    },
    {
      name: 'phone',
      type: 'text',
    },
    {
      name: 'matterType',
      type: 'select',
      options: [
        { label: 'Civil', value: 'civil' },
        { label: 'Land', value: 'land' },
        { label: 'Family', value: 'family' },
        { label: 'Corporate', value: 'corporate' },
        { label: 'Criminal', value: 'criminal' },
        { label: 'Labor', value: 'labor' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
    },
    {
      name: 'language',
      type: 'select',
      options: [
        { label: 'Vietnamese', value: 'vi' },
        { label: 'English', value: 'en' },
      ],
    },
    {
      name: 'submittedAt',
      type: 'date',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
      defaultValue: () => new Date().toISOString(),
    },
    { name: 'sourceUrl', type: 'text', admin: { readOnly: true } },
    { name: 'acceptLanguage', type: 'text', admin: { readOnly: true } },
    { name: 'userAgent', type: 'text', admin: { readOnly: true } },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      access: {
        create: ({ req: { user } }) => user?.role === 'admin',
        update: ({ req: { user } }) => user?.role === 'admin',
      },
      options: [
        { label: 'New', value: 'new' },
        { label: 'Reviewed', value: 'reviewed' },
        { label: 'Contacted', value: 'contacted' },
        { label: 'Closed', value: 'closed' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    { name: 'requestId', type: 'text', unique: true, admin: { readOnly: true } },
    { name: 'requestHash', type: 'text', admin: { hidden: true } },
    { name: 'notificationEmail', type: 'email', admin: { readOnly: true, description: 'Approved destination captured when the enquiry was saved.' } },
    { name: 'notificationDomain', type: 'text', admin: { readOnly: true } },
    { name: 'notificationStatus', type: 'select', defaultValue: 'not_requested', index: true,
      options: [
        { label: 'Not requested (legacy/manual)', value: 'not_requested' },
        { label: 'Waiting to send', value: 'pending' },
        { label: 'Sending', value: 'sending' },
        { label: 'Waiting to retry', value: 'retry' },
        { label: 'Accepted by email service', value: 'accepted' },
        { label: 'Failed — review required', value: 'failed' },
      ], admin: { readOnly: true, position: 'sidebar' } },
    { name: 'notificationAttempts', type: 'number', defaultValue: 0, admin: { readOnly: true } },
    { name: 'notificationDueAt', type: 'date', index: true, admin: { readOnly: true } },
    { name: 'notificationLease', type: 'text', admin: { hidden: true } },
    { name: 'notificationLeaseUntil', type: 'date', admin: { readOnly: true } },
    { name: 'notificationMessageId', type: 'text', admin: { readOnly: true } },
    { name: 'notificationAcceptedAt', type: 'date', admin: { readOnly: true } },
    { name: 'notificationFailure', type: 'text', admin: { readOnly: true, description: 'Safe error code; client details are never copied into delivery errors.' } },
    { name: 'retryNotification', type: 'checkbox', virtual: true, admin: { readOnly: false, description: 'For a failed notification: check and save to try again after correcting the configuration.' } },
  ],
}
