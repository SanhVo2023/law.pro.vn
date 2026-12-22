import type { MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

// Enquiry form intake (ported from vothienhien.com). Same tables and indexes
// as vothienhien.com's production schema for contact_submissions and
// contact_settings; the owner applies these statements to D1 by hand.
export const statements = [
  "CREATE TABLE `contact_submissions` ( `id` integer PRIMARY KEY NOT NULL, `name` text NOT NULL, `email` text NOT NULL, `phone` text, `matter_type` text, `message` text NOT NULL, `language` text, `submitted_at` text, `source_url` text, `accept_language` text, `user_agent` text, `status` text DEFAULT 'new', `updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL, `created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL, `request_id` text, `request_hash` text, `notification_email` text, `notification_domain` text, `notification_status` text DEFAULT 'not_requested', `notification_attempts` numeric DEFAULT 0, `notification_due_at` text, `notification_lease` text, `notification_lease_until` text, `notification_message_id` text, `notification_accepted_at` text, `notification_failure` text );",
  "CREATE INDEX `contact_submissions_updated_at_idx` ON `contact_submissions` (`updated_at`);",
  "CREATE INDEX `contact_submissions_created_at_idx` ON `contact_submissions` (`created_at`);",
  "CREATE UNIQUE INDEX `contact_submissions_request_id_idx` ON `contact_submissions` (`request_id`);",
  "CREATE INDEX `contact_submissions_notification_status_idx` ON `contact_submissions` (`notification_status`);",
  "CREATE INDEX `contact_submissions_notification_due_at_idx` ON `contact_submissions` (`notification_due_at`);",
  "CREATE TABLE `contact_settings` ( `id` integer PRIMARY KEY NOT NULL, `enabled` integer DEFAULT false, `turnstile_site_key` text, `notification_email` text, `updated_at` text, `created_at` text );",
  "CREATE TABLE `contact_settings_texts` ( `id` integer PRIMARY KEY NOT NULL, `order` integer NOT NULL, `parent_id` integer NOT NULL, `path` text NOT NULL, `text` text, FOREIGN KEY (`parent_id`) REFERENCES `contact_settings`(`id`) ON UPDATE no action ON DELETE cascade );",
  "CREATE INDEX `contact_settings_texts_order_parent` ON `contact_settings_texts` (`order`,`parent_id`);",
  "ALTER TABLE `payload_locked_documents_rels` ADD `contact_submissions_id` integer REFERENCES `contact_submissions`(`id`) ON UPDATE no action ON DELETE cascade;",
  "CREATE INDEX `payload_locked_documents_rels_contact_submissions_id_idx` ON `payload_locked_documents_rels` (`contact_submissions_id`);",
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.$client.batch(statements.map(statement => db.$client.prepare(statement)))
}

export async function down(): Promise<void> {
  throw new Error('Restore a verified D1 backup with its matching application version; do not drop saved enquiry delivery records.')
}
