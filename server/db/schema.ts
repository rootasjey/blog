import type { CoverLayout } from '../../shared/utils/cover-layout'
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  avatar: text('avatar').notNull().default(''),
  biography: text('biography').notNull().default(''),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  email: text('email').notNull().unique(),
  email_verified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  access_role: text('access_role').notNull().default('reader'),
  job: text('job').notNull().default(''),
  language: text('language').notNull().default('en'),
  last_login_at: text('last_login_at'),
  location: text('location').notNull().default(''),
  name: text('name').notNull().unique(),
  slug: text('slug'),
  password: text('password').notNull(),
  role: text('role').notNull().default('user'),
  socials: text('socials').notNull().default('[]'),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const email_verification_tokens = sqliteTable('email_verification_tokens', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  user_id: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  token_hash: text('token_hash').notNull().unique(),
  expires_at: text('expires_at').notNull(),
  used_at: text('used_at'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const password_recovery = sqliteTable('password_recovery', {
  user_id: integer('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  email: text('email'),
  token_hash: text('token_hash').unique(),
  issued_at: integer('issued_at'),
  expires_at: integer('expires_at'),
  reset_at: integer('reset_at'),
})

export const posts = sqliteTable('posts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  blob_path: text('blob_path'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  description: text('description'),
  image_alt: text('image_alt'),
  image_ext: text('image_ext'),
  image_layout: text('image_layout', { mode: 'json' }).$type<CoverLayout>(),
  image_loop: integer('image_loop', { mode: 'boolean' }).notNull().default(true),
  image_src: text('image_src'),
  language: text('language').notNull().default('en'),
  links: text('links').notNull().default('{}'),
  metrics_comments: integer('metrics_comments').notNull().default(0),
  metrics_likes: integer('metrics_likes').notNull().default(0),
  metrics_views: integer('metrics_views').notNull().default(0),
  name: text('name').notNull(),
  published_at: text('published_at'),
  slug: text('slug').notNull().unique(),
  status: text('status').notNull().default('draft'),
  content_revision: integer('content_revision').notNull().default(0),
  translation_group_id: text('translation_group_id'),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  user_id: integer('user_id').notNull(),
})

export const tags = sqliteTable('tags', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  title_fr: text('title_fr').notNull().default(''),
  title_en: text('title_en').notNull().default(''),
  title_es: text('title_es').notNull().default(''),
  title_de: text('title_de').notNull().default(''),
  title_it: text('title_it').notNull().default(''),
  category: text('category').notNull().default('general'),
  description: text('description').notNull().default(''),
  description_fr: text('description_fr').notNull().default(''),
  description_en: text('description_en').notNull().default(''),
  description_es: text('description_es').notNull().default(''),
  description_de: text('description_de').notNull().default(''),
  description_it: text('description_it').notNull().default(''),
  icon: text('icon'),
  icon_svg: text('icon_svg'),
  color: text('color'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const post_tags = sqliteTable('post_tags', {
  post_id: integer('post_id').notNull(),
  tag_id: integer('tag_id').notNull(),
})

export const post_authors = sqliteTable('post_authors', {
  post_id: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  user_id: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  position: integer('position').notNull().default(0),
}, (table) => [primaryKey({ columns: [table.post_id, table.user_id] })])

export const messages = sqliteTable('messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  ip_address: text('ip_address'),
  message: text('message').notNull(),
  priority: text('priority').notNull().default('normal'),
  read: integer('read', { mode: 'boolean' }).notNull().default(false),
  sender_email: text('sender_email').notNull(),
  spam: integer('spam', { mode: 'boolean' }).notNull().default(false),
  subject: text('subject').notNull(),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const post_collaborators = sqliteTable('post_collaborators', {
  post_id: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  user_id: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  invited_by: integer('invited_by').notNull().references(() => users.id),
  can_edit: integer('can_edit', { mode: 'boolean' }).notNull().default(true),
  can_publish: integer('can_publish', { mode: 'boolean' }).notNull().default(false),
  can_propose: integer('can_propose', { mode: 'boolean' }).notNull().default(false),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [primaryKey({ columns: [table.post_id, table.user_id] })])

export const newsletter_subscribers = sqliteTable('newsletter_subscribers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  user_id: integer('user_id'),
  status: text('status').notNull().default('subscribed'),
  verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
  confirmed_at: text('confirmed_at'),
  resend_message_id: text('resend_message_id'),
  metadata: text('metadata').notNull().default('{}'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const post_images = sqliteTable('post_images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull(),
  pathname: text('pathname').notNull().unique(),
  filename: text('filename').notNull(),
  content_type: text('content_type'),
  size: integer('size'),
  in_use: integer('in_use', { mode: 'boolean' }).notNull().default(false),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const post_videos = sqliteTable('post_videos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull(),
  pathname: text('pathname').notNull().unique(),
  filename: text('filename').notNull(),
  content_type: text('content_type'),
  size: integer('size'),
  poster_path: text('poster_path'),
  poster_filename: text('poster_filename'),
  in_use: integer('in_use', { mode: 'boolean' }).notNull().default(false),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const post_audios = sqliteTable('post_audios', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull(),
  pathname: text('pathname').notNull().unique(),
  filename: text('filename').notNull(),
  content_type: text('content_type'),
  size: integer('size'),
  in_use: integer('in_use', { mode: 'boolean' }).notNull().default(false),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const ai_requests = sqliteTable('ai_requests', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  user_id: integer('user_id').notNull(),
  post_id: integer('post_id'),
  action: text('action').notNull(),
  provider: text('provider').notNull().default('cloudflare'),
  model: text('model'),
  tokens_input: integer('tokens_input'),
  tokens_output: integer('tokens_output'),
  status: text('status').notNull().default('completed'),
  duration_ms: integer('duration_ms'),
  error_code: text('error_code'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})

export const api_keys = sqliteTable('api_keys', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  user_id: integer('user_id').notNull(),
  name: text('name').notNull(),
  hash: text('hash').notNull().unique(),
  prefix: text('prefix').notNull(),
  scopes: text('scopes').notNull().default('["*"]'),
  post_ids: text('post_ids').notNull().default('[]'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  expires_at: text('expires_at'),
  last_used_at: text('last_used_at'),
  revoked_at: text('revoked_at'),
})

export const post_revisions = sqliteTable('post_revisions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  revision: integer('revision').notNull(),
  blob_path: text('blob_path').notNull(),
  content_hash: text('content_hash').notNull(),
  media_paths: text('media_paths').notNull().default('[]'),
  source: text('source').notNull().default('editor'),
  created_by: integer('created_by').notNull().references(() => users.id),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index('idx_post_revisions_created_at').on(table.created_at)])

export const post_proposals = sqliteTable('post_proposals', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  base_revision: integer('base_revision').notNull(),
  article: text('article').notNull(),
  summary: text('summary').notNull().default(''),
  status: text('status').notNull().default('pending'),
  submitter_user_id: integer('submitter_user_id').notNull().references(() => users.id),
  submitter_name: text('submitter_name').notNull(),
  api_key_id: integer('api_key_id').references(() => api_keys.id),
  api_key_name: text('api_key_name'),
  decided_by: integer('decided_by').references(() => users.id),
  decided_at: text('decided_at'),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index('idx_post_proposals_post_status').on(table.post_id, table.status, table.created_at)])

export const post_media_gc = sqliteTable('post_media_gc', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  pathname: text('pathname').notNull().unique(),
  status: text('status').notNull().default('pending'),
  delete_after: text('delete_after').notNull(),
  attempts: integer('attempts').notNull().default(0),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index('idx_post_media_gc_due').on(table.status, table.delete_after)])

export const post_blob_gc = sqliteTable('post_blob_gc', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  post_id: integer('post_id').notNull(),
  slug: text('slug').notNull(),
  prefix: text('prefix').notNull(),
  status: text('status').notNull().default('pending'),
  delete_after: text('delete_after').notNull(),
  quiet_until: text('quiet_until').notNull(),
  attempts: integer('attempts').notNull().default(0),
  created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index('idx_post_blob_gc_due').on(table.status, table.delete_after),
  uniqueIndex('idx_post_blob_gc_post_prefix').on(table.post_id, table.prefix),
])

export const site_settings = sqliteTable('site_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  value: text('value').notNull().default('{}'),
  created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
  updated_at: text('updated_at').default(sql`CURRENT_TIMESTAMP`),
})
