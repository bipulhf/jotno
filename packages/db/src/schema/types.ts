import { customType } from 'drizzle-orm/pg-core'

/** Case-insensitive text (citext extension). */
export const citext = customType<{ data: string }>({
  dataType() {
    return 'citext'
  },
})
