import { customType } from 'drizzle-orm/pg-core'

/** Case-insensitive text (citext extension). */
export const citext = customType<{ data: string }>({
  dataType() {
    return 'citext'
  },
})

/** Postgres full-text vector (read-only generated column). */
export const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector'
  },
})
