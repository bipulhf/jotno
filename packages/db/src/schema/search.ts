import { sql } from 'drizzle-orm'
import { date, index, integer, pgTable, text, timestamp, uuid, vector } from 'drizzle-orm/pg-core'
import { families, members } from './identity'
import { recordStatus, records, recordType, visibilityEnum } from './records'
import { tsvector } from './types'

export const EMBEDDING_DIMENSIONS = 1536

/**
 * Search chunks (04, 05 §3): one or more per confirmed / file-only record. Family, member, visibility
 * and status are denormalised so search can be scoped without joining records.
 */
export const searchChunks = pgTable(
  'search_chunks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    recordId: uuid('record_id')
      .notNull()
      .references(() => records.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    visibility: visibilityEnum('visibility').notNull(),
    status: recordStatus('status').notNull(),
    recordType: recordType('record_type').notNull(),
    recordDate: date('record_date'),
    chunkIndex: integer('chunk_index').notNull().default(0),
    content: text('content').notNull(),
    tsv: tsvector('tsv').generatedAlwaysAs(sql`to_tsvector('simple', jt_unaccent(content))`),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('search_chunks_tsv').using('gin', t.tsv),
    index('search_chunks_trgm').using('gin', sql`lower(${t.content}) gin_trgm_ops`),
    index('search_chunks_embedding').using('hnsw', t.embedding.op('vector_cosine_ops')),
    index('search_chunks_family').on(t.familyId),
    index('search_chunks_record').on(t.recordId),
  ],
)
