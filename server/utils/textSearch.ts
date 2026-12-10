import { sql, type SQLWrapper } from 'drizzle-orm'

/** Match a literal substring without D1's 50-byte LIKE/GLOB pattern limit. */
export function containsTextCaseInsensitive(column: SQLWrapper, value: string) {
  return sql`instr(lower(${column}), lower(${value})) > 0`
}
