import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MIGRATIONS_DIR = fileURLToPath(new URL('../packages/api/migrations/', import.meta.url))
export const MIGRATION_NAME_PATTERN = /^\d{4}_[A-Za-z0-9_]+\.sql$/u

export async function selectMigrationsThrough(localMigrations, pendingMigrations, through, verifyIndependent) {
  assertMigrationList(localMigrations, 'STAGED_D1_LOCAL_MIGRATIONS_INVALID')
  assertMigrationList(pendingMigrations, 'STAGED_D1_PENDING_MIGRATIONS_INVALID')
  if (!localMigrations.includes(through)) throw new Error('STAGED_D1_CUTOFF_NOT_FOUND')
  if (pendingMigrations.length === 0) return []

  const known = new Set(localMigrations)
  if (pendingMigrations.some(name => !known.has(name))) throw new Error('STAGED_D1_PENDING_MIGRATION_UNKNOWN')
  const pending = new Set(pendingMigrations)
  const first = localMigrations.indexOf(pendingMigrations[0])
  const omitted = localMigrations.slice(first).filter(name => !pending.has(name))
  if (omitted.length && !(await verifyIndependent?.(omitted))) {
    throw new Error('STAGED_D1_PENDING_MIGRATIONS_NOT_CONTIGUOUS')
  }
  return pendingMigrations.filter(name => name <= through)
}

export function parsePendingMigrations(output) {
  const matches = String(output).match(/\b\d{4}_[A-Za-z0-9_]+\.sql\b/gu) || []
  return [...new Set(matches)]
}

// 独立发布过的索引和维护表必须同时命中目标库迁移记录、对象归属和完整定义。
export async function verifyIndependentMigrations(names, queryDatabase) {
  assertMigrationList(names, 'STAGED_D1_LOCAL_MIGRATIONS_INVALID')
  const indexStatement = /^CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+([A-Za-z_]\w*)\s+ON\s+([A-Za-z_]\w*)\s*\([^;]+\)(?:\s+WHERE\s+[^;]+)?;$/iu
  const expected = []
  const definitions = new Map()
  for (const name of names) {
    const sql = await readFile(join(MIGRATIONS_DIR, name), 'utf8')
    const statement = sql.replace(/^\s*--[^\n]*$/gmu, '').trim()
    const match = indexStatement.exec(statement)
    if (match) {
      expected.push(`('${name}', 'index', '${match[1]}', '${match[2]}')`)
    } else if (name === '0123_daily_maintenance_steps.sql' && /^CREATE TABLE IF NOT EXISTS daily_maintenance_steps \([^;]+\);$/u.test(statement)) {
      expected.push(`('${name}', 'table', 'daily_maintenance_steps', 'daily_maintenance_steps')`)
    } else {
      return false
    }
    definitions.set(name, schemaTokens(statement))
  }
  const query = `
    WITH expected(migration, kind, object_name, table_name) AS (VALUES ${expected.join(', ')})
    SELECT history.name, schema.sql FROM expected
    JOIN d1_migrations AS history ON history.name = expected.migration
    JOIN sqlite_schema AS schema ON schema.type = expected.kind
      AND schema.name = expected.object_name AND schema.tbl_name = expected.table_name
  `
  const rows = await queryDatabase(query)
  if (!Array.isArray(rows) || rows.length !== names.length) return false
  const recorded = new Map(rows.map(row => [row.name, schemaTokens(row.sql)]))
  return names.every(name => recorded.get(name) === definitions.get(name))
}

// SQLite 会省略 IF NOT EXISTS，Wrangler 也可能调整换行。保留表达式和条件中的字符串字面量。
function schemaTokens(sql) {
  if (typeof sql !== 'string') return null
  const definition = sql.trim().replace(/^CREATE\s+(INDEX|TABLE)\s+IF\s+NOT\s+EXISTS\s+/iu, 'CREATE $1 ').replace(/;$/u, '')
  const tokens = definition.match(/'(?:''|[^'])*'|"(?:""|[^"])*"|\w+|[^\s]/gu) ?? []
  return JSON.stringify(tokens.map(token => /^\w/u.test(token) ? token.toLowerCase() : token))
}

function assertMigrationList(value, code) {
  if (!Array.isArray(value)
    || value.some(name => typeof name !== 'string' || !MIGRATION_NAME_PATTERN.test(name))
    || new Set(value).size !== value.length
    || value.some((name, index) => index > 0 && value[index - 1].localeCompare(name) >= 0)) {
    throw new Error(code)
  }
}
