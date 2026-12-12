import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'
import {
  applyStagedD1Migrations,
  buildTemporaryWranglerConfig,
  main,
  parsePendingMigrations,
  selectMigrationsThrough,
} from './apply-staged-d1-migrations.mjs'

const LOCAL = [
  '0115_app_notification_content_lifecycle.sql',
  '0116_legacy_import_operational_integrity.sql',
  '0117_legacy_import_processing_lease_guard_reservation.sql',
  '0118_external_import_queue_integrity.sql',
  '0119_legacy_import_processing_lease_guards.sql',
  '0120_marketing_landing_page_stage_a.sql',
  '0121_registration_recovery_user_index.sql',
]
const EXTENSION_CUTOFF = '0118_external_import_queue_integrity.sql'
const CONTRACT_GUARD = '0119_legacy_import_processing_lease_guards.sql'
const INDEX = '0121_registration_recovery_user_index.sql'
const POST_ACTIVATION = LOCAL.slice(-3)
const TARGET = { databaseName: 'meigallery-db-dev', databaseId: 'dev-database-id' }

describe('分阶段 D1 migration 执行器', () => {
  it('只选择连续待执行前缀到指定扩展边界', async () => {
    const pending = LOCAL.slice(1)
    assert.deepEqual(
      await selectMigrationsThrough(LOCAL, pending, EXTENSION_CUTOFF),
      pending.slice(0, -3),
    )
    assert.deepEqual(
      await selectMigrationsThrough(LOCAL, pending, '0115_app_notification_content_lifecycle.sql'),
      [],
    )
  })

  it('拒绝跳号、乱序和仓库外 migration 名称', async () => {
    await assert.rejects(
      () => selectMigrationsThrough(LOCAL, [LOCAL[1], LOCAL[3], LOCAL[4], LOCAL[5]], CONTRACT_GUARD),
      /STAGED_D1_PENDING_MIGRATIONS_NOT_CONTIGUOUS/u,
    )
    await assert.rejects(
      () => selectMigrationsThrough(LOCAL, [LOCAL[2], LOCAL[1], LOCAL[3], LOCAL[4], LOCAL[5]], CONTRACT_GUARD),
      /STAGED_D1_PENDING_MIGRATIONS_INVALID/u,
    )
    await assert.rejects(
      () => selectMigrationsThrough(LOCAL, LOCAL.slice(1), '0120_unknown.sql'),
      /STAGED_D1_CUTOFF_NOT_FOUND/u,
    )
  })

  it('应用后必须精确核对剩余 migration，不能静默越界', async () => {
    const calls = []
    const result = await applyStagedD1Migrations({
      environment: 'dev',
      confirmDatabase: TARGET.databaseName,
      through: EXTENSION_CUTOFF,
      apply: true,
      target: TARGET,
      listLocalMigrations: async () => LOCAL,
      listPendingMigrations: async () => LOCAL.slice(1),
      listPendingMigrationsAfter: async () => POST_ACTIVATION,
      applySelectedMigrations: async names => calls.push(names),
    })
    assert.equal(result.status, 'applied')
    assert.deepEqual(calls, [LOCAL.slice(1, -3)])
    assert.deepEqual(result.remaining, POST_ACTIVATION)

    await assert.rejects(
      applyStagedD1Migrations({
        environment: 'dev',
        confirmDatabase: TARGET.databaseName,
        through: EXTENSION_CUTOFF,
        apply: true,
        target: TARGET,
        listLocalMigrations: async () => LOCAL,
        listPendingMigrations: async () => LOCAL.slice(1),
        listPendingMigrationsAfter: async () => [],
        applySelectedMigrations: async () => undefined,
      }),
      /STAGED_D1_POST_APPLY_MISMATCH/u,
    )
  })

  it('提前登记的独立索引不阻断开发主线分阶段升级，也不放行未登记的缺口', async () => {
    const later = '0122_future.sql'
    const options = {
      environment: 'production', target: TARGET, confirmDatabase: TARGET.databaseName,
      listLocalMigrations: async () => [...LOCAL, later],
      listPendingMigrations: async () => [...LOCAL.slice(1, -1), later],
    }
    const history = names => async (_command, args) => {
      assert.ok(args.includes('--remote'))
      assert.ok(args.includes(TARGET.databaseName))
      const sql = args[args.indexOf('--command') + 1]
      assert.match(sql, /JOIN d1_migrations AS history/u)
      assert.match(sql, /JOIN sqlite_schema AS schema/u)
      assert.ok(sql.includes(`('${INDEX}', 'index', 'idx_attribution_registration_user', 'attribution_conversion_facts')`))
      const definition = await readFile(new URL(`../packages/api/migrations/${INDEX}`, import.meta.url), 'utf8')
      const indexSql = definition.slice(definition.indexOf('CREATE INDEX')).replace(' IF NOT EXISTS', '').trim()
      return { status: 'passed', stdout: JSON.stringify([{ success: true, results: names.map(name => ({ name, sql: indexSql })) }]) }
    }
    const plan = await applyStagedD1Migrations({ ...options, through: INDEX, runCommand: history([INDEX]) })
    assert.deepEqual(plan.selected, LOCAL.slice(1, -1))
    assert.deepEqual(plan.remaining, [later])
    const early = await applyStagedD1Migrations({ ...options, through: EXTENSION_CUTOFF, runCommand: history([INDEX]) })
    assert.deepEqual(early.selected, LOCAL.slice(1, -3))
    await assert.rejects(
      applyStagedD1Migrations({ ...options, through: INDEX, runCommand: history([]) }),
      /STAGED_D1_PENDING_MIGRATIONS_NOT_CONTIGUOUS/u,
    )
    await assert.rejects(
      applyStagedD1Migrations({
        ...options, through: INDEX, listPendingMigrations: async () => [LOCAL[3], LOCAL[5], later],
        runCommand: history([CONTRACT_GUARD, INDEX]),
      }),
      /STAGED_D1_PENDING_MIGRATIONS_NOT_CONTIGUOUS/u,
    )
  })

  it('默认只生成计划，且数据库名称必须逐字确认', async () => {
    let applied = false
    const options = {
      environment: 'dev',
      through: EXTENSION_CUTOFF,
      target: TARGET,
      listLocalMigrations: async () => LOCAL,
      listPendingMigrations: async () => LOCAL.slice(1),
      applySelectedMigrations: async () => { applied = true },
    }
    await assert.rejects(
      applyStagedD1Migrations({ ...options, confirmDatabase: 'meigallery-db' }),
      /STAGED_D1_DATABASE_CONFIRMATION_REQUIRED/u,
    )
    const planned = await applyStagedD1Migrations({ ...options, confirmDatabase: TARGET.databaseName })
    assert.equal(planned.status, 'planned')
    assert.deepEqual(planned.remaining, POST_ACTIVATION)
    assert.equal(applied, false)
  })

  it('临时 Wrangler 配置只绑定被确认的目标 D1', () => {
    const source = buildTemporaryWranglerConfig(TARGET)
    assert.match(source, /database_name = "meigallery-db-dev"/u)
    assert.match(source, /database_id = "dev-database-id"/u)
    assert.match(source, /migrations_dir = "migrations"/u)
    assert.doesNotMatch(source, /meigallery-db"/u)
  })

  it('解析 Wrangler 表格去重并以稳定错误码拒绝错误 CLI 目标', async () => {
    assert.deepEqual(parsePendingMigrations(`│ ${LOCAL[1]} │\n│ ${LOCAL[1]} │\n│ ${LOCAL[2]} │`), LOCAL.slice(1, 3))
    let output = ''
    const code = await main({
      argv: ['--environment=production', '--confirm-database=meigallery-db-dev', `--through=${EXTENSION_CUTOFF}`],
      stdout: { write: value => { output += value } },
      target: { databaseName: 'meigallery-db', databaseId: 'production-id' },
    })
    assert.equal(code, 1)
    assert.match(output, /STAGED_D1_DATABASE_CONFIRMATION_REQUIRED/u)
  })
})
