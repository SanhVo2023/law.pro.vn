import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-d1-sqlite'

// Atomic additive upgrade: retain all originals and backfill private revisions.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const statements = [
  "CREATE TABLE `_articles_v_version_key_takeaways` (\n  `_order` integer NOT NULL,\n  `_parent_id` integer NOT NULL,\n  `_locale` text NOT NULL,\n  `id` integer PRIMARY KEY NOT NULL,\n  `point` text,\n  `_uuid` text,\n  FOREIGN KEY (`_parent_id`) REFERENCES `_articles_v` (`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE INDEX `_articles_v_version_key_takeaways_order_idx` ON `_articles_v_version_key_takeaways` (`_order`)",
  "CREATE INDEX `_articles_v_version_key_takeaways_parent_id_idx` ON `_articles_v_version_key_takeaways` (`_parent_id`)",
  "CREATE INDEX `_articles_v_version_key_takeaways_locale_idx` ON `_articles_v_version_key_takeaways` (`_locale`)",
  "CREATE TABLE `_articles_v_version_footnotes` (\n  `_order` integer NOT NULL,\n  `_parent_id` integer NOT NULL,\n  `_locale` text NOT NULL,\n  `id` integer PRIMARY KEY NOT NULL,\n  `label` text,\n  `body` text,\n  `url` text,\n  `_uuid` text,\n  FOREIGN KEY (`_parent_id`) REFERENCES `_articles_v` (`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE INDEX `_articles_v_version_footnotes_order_idx` ON `_articles_v_version_footnotes` (`_order`)",
  "CREATE INDEX `_articles_v_version_footnotes_parent_id_idx` ON `_articles_v_version_footnotes` (`_parent_id`)",
  "CREATE INDEX `_articles_v_version_footnotes_locale_idx` ON `_articles_v_version_footnotes` (`_locale`)",
  "CREATE TABLE `_articles_v` (\n  `id` integer PRIMARY KEY NOT NULL,\n  `parent_id` integer,\n  `version_slug` text,\n  `version_slug_en` text,\n  `version_category_id` integer,\n  `version_author_id` integer,\n  `version_series_id` integer,\n  `version_series_order` numeric,\n  `version_featured_image_id` integer,\n  `version_published_date` text,\n  `version_reading_time` numeric,\n  `version_content_type` text DEFAULT 'analysis',\n  `version_updated_at` text,\n  `version_created_at` text,\n  `version__status` text DEFAULT 'draft',\n  `created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,\n  `updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,\n  `snapshot` integer,\n  `published_locale` text,\n  `latest` integer,\n  FOREIGN KEY (`parent_id`) REFERENCES `articles` (`id`) ON UPDATE no action ON DELETE set null,\n  FOREIGN KEY (`version_category_id`) REFERENCES `categories` (`id`) ON UPDATE no action ON DELETE set null,\n  FOREIGN KEY (`version_author_id`) REFERENCES `authors` (`id`) ON UPDATE no action ON DELETE set null,\n  FOREIGN KEY (`version_series_id`) REFERENCES `series` (`id`) ON UPDATE no action ON DELETE set null,\n  FOREIGN KEY (`version_featured_image_id`) REFERENCES `media` (`id`) ON UPDATE no action ON DELETE set null\n)",
  "CREATE INDEX `_articles_v_parent_idx` ON `_articles_v` (`parent_id`)",
  "CREATE INDEX `_articles_v_version_version_slug_idx` ON `_articles_v` (`version_slug`)",
  "CREATE INDEX `_articles_v_version_version_category_idx` ON `_articles_v` (`version_category_id`)",
  "CREATE INDEX `_articles_v_version_version_author_idx` ON `_articles_v` (`version_author_id`)",
  "CREATE INDEX `_articles_v_version_version_series_idx` ON `_articles_v` (`version_series_id`)",
  "CREATE INDEX `_articles_v_version_version_featured_image_idx` ON `_articles_v` (`version_featured_image_id`)",
  "CREATE INDEX `_articles_v_version_version_updated_at_idx` ON `_articles_v` (`version_updated_at`)",
  "CREATE INDEX `_articles_v_version_version_created_at_idx` ON `_articles_v` (`version_created_at`)",
  "CREATE INDEX `_articles_v_version_version__status_idx` ON `_articles_v` (`version__status`)",
  "CREATE INDEX `_articles_v_created_at_idx` ON `_articles_v` (`created_at`)",
  "CREATE INDEX `_articles_v_updated_at_idx` ON `_articles_v` (`updated_at`)",
  "CREATE INDEX `_articles_v_snapshot_idx` ON `_articles_v` (`snapshot`)",
  "CREATE INDEX `_articles_v_published_locale_idx` ON `_articles_v` (`published_locale`)",
  "CREATE INDEX `_articles_v_latest_idx` ON `_articles_v` (`latest`)",
  "CREATE TABLE `_articles_v_locales` (\n  `version_title` text,\n  `version_excerpt` text,\n  `version_content` text,\n  `version_meta_title` text,\n  `version_meta_description` text,\n  `version_meta_image_id` integer,\n  `id` integer PRIMARY KEY NOT NULL,\n  `_locale` text NOT NULL,\n  `_parent_id` integer NOT NULL,\n  FOREIGN KEY (`version_meta_image_id`) REFERENCES `media` (`id`) ON UPDATE no action ON DELETE set null,\n  FOREIGN KEY (`_parent_id`) REFERENCES `_articles_v` (`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE INDEX `_articles_v_version_meta_version_meta_image_idx` ON `_articles_v_locales` (`version_meta_image_id`,`_locale`)",
  "CREATE UNIQUE INDEX `_articles_v_locales_locale_parent_id_unique` ON `_articles_v_locales` (`_locale`,`_parent_id`)",
  "CREATE INDEX `_articles_v_locales_parent_id_idx` ON `_articles_v_locales` (`_parent_id`)",
  "CREATE TABLE `_articles_v_rels` (\n  `id` integer PRIMARY KEY NOT NULL,\n  `order` integer,\n  `parent_id` integer NOT NULL,\n  `path` text NOT NULL,\n  `tags_id` integer,\n  `articles_id` integer,\n  FOREIGN KEY (`parent_id`) REFERENCES `_articles_v` (`id`) ON UPDATE no action ON DELETE cascade,\n  FOREIGN KEY (`tags_id`) REFERENCES `tags` (`id`) ON UPDATE no action ON DELETE cascade,\n  FOREIGN KEY (`articles_id`) REFERENCES `articles` (`id`) ON UPDATE no action ON DELETE cascade\n)",
  "CREATE INDEX `_articles_v_rels_order_idx` ON `_articles_v_rels` (`order`)",
  "CREATE INDEX `_articles_v_rels_parent_idx` ON `_articles_v_rels` (`parent_id`)",
  "CREATE INDEX `_articles_v_rels_path_idx` ON `_articles_v_rels` (`path`)",
  "CREATE INDEX `_articles_v_rels_tags_id_idx` ON `_articles_v_rels` (`tags_id`)",
  "CREATE INDEX `_articles_v_rels_articles_id_idx` ON `_articles_v_rels` (`articles_id`)",
  "ALTER TABLE articles ADD _status text DEFAULT 'draft'",
  "CREATE INDEX articles__status_idx ON articles (_status)",
  "INSERT INTO _articles_v (parent_id, version_slug, version_slug_en, version_category_id, version_author_id, version_series_id, version_series_order, version_featured_image_id, version_published_date, version_reading_time, version_content_type, version_updated_at, version_created_at, version__status, latest) SELECT id, slug, slug_en, category_id, author_id, series_id, series_order, featured_image_id, published_date, reading_time, content_type, updated_at, created_at, 'draft', 1 FROM articles",
  "INSERT INTO _articles_v_locales (version_title, version_excerpt, version_content, version_meta_title, version_meta_description, version_meta_image_id, _locale, _parent_id) SELECT l.title, l.excerpt, l.content, l.meta_title, l.meta_description, l.meta_image_id, l._locale, v.id FROM articles_locales l JOIN _articles_v v ON v.parent_id = l._parent_id",
  "INSERT INTO _articles_v_version_key_takeaways (_order, _locale, point, _uuid, _parent_id) SELECT a._order, a._locale, a.point, a.id, v.id FROM articles_key_takeaways a JOIN _articles_v v ON v.parent_id = a._parent_id",
  "INSERT INTO _articles_v_version_footnotes (_order, _locale, label, body, url, _uuid, _parent_id) SELECT a._order, a._locale, a.label, a.body, a.url, a.id, v.id FROM articles_footnotes a JOIN _articles_v v ON v.parent_id = a._parent_id",
  "INSERT INTO _articles_v_rels (`order`, parent_id, path, tags_id, articles_id) SELECT r.`order`, v.id, 'version.' || r.path, r.tags_id, r.articles_id FROM articles_rels r JOIN _articles_v v ON v.parent_id = r.parent_id"
]
  await db.$client.batch(statements.map(statement => db.$client.prepare(statement)))
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  void _args
  throw new Error('Publication rollback is blocked: preserve draft history and publication policy. Restore a validated backup with matching application code, or use a forward migration.')
}
