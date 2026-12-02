import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { copyFile, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execute = promisify(execFile)
let fromNitro = createRequire(new URL('../packages/web/package.json', import.meta.url))
for (const name of ['nuxt', '@nuxt/nitro-server', 'nitropack']) {
  fromNitro = createRequire(fromNitro.resolve(`${name}/package.json`))
}
const fromTracer = createRequire(fromNitro.resolve('@vercel/nft/package.json'))
const installerManifest = fromTracer.resolve('@mapbox/node-pre-gyp/package.json')
const cli = join(dirname(installerManifest), 'bin/node-pre-gyp')

test('Nitro 使用的原生安装器可以打包、回读、安装并追踪同一份原生模块', { timeout: 60_000 }, async (t) => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'meigallery-native-archive-')))
  t.after(() => rm(root, { recursive: true, force: true }))
  const binding = join(root, 'binding')
  const binary = join(binding, 'sample.node')
  const scope = join(root, 'node_modules/@mapbox')
  await mkdir(scope, { recursive: true })
  await symlink(dirname(installerManifest), join(scope, 'node-pre-gyp'), 'junction')
  await mkdir(binding)

  // 复用 Rollup 为当前操作系统和架构选出的可加载原生模块。
  const rollup = createRequire(fromNitro.resolve('rollup/package.json'))
  rollup('rollup/parseAst')
  const native = rollup.cache[rollup.resolve('./dist/native.js')].children.find(child => child.filename.endsWith('.node'))
  assert.ok(native, 'Rollup 应已加载本平台的原生模块')
  await copyFile(native.filename, binary)
  await mkdir(join(binding, '@assets'))
  await writeFile(join(binding, '@assets/data.txt'), '原生模块附属文件')
  await writeFile(join(binding, 'support.dat'), '新版附属文件')
  await writeFile(join(root, 'package.json'), JSON.stringify({
    name: 'meigallery-archive-test', version: '1.0.0', main: 'index.cjs',
    binary: {
      module_name: 'sample', module_path: './binding', package_name: 'sample.tgz',
      host: 'https://archive.invalid/', bucket: 'fixture', region: 'us-east-1',
    },
  }))
  await writeFile(join(root, 'index.cjs'), "module.exports = require(require('@mapbox/node-pre-gyp').find(require.resolve('./package.json')))\n")

  async function run(args, env = {}) {
    return execute(process.execPath, args, { cwd: root, timeout: 20_000, env: { ...process.env, ...env } })
  }
  await run([cli, 'package'])
  await rm(binding, { recursive: true })
  await run([cli, 'testpackage'])
  const expected = await readFile(native.filename)
  assert.deepEqual(await readFile(binary), expected)

  // 在安装器的回调当场读取文件，确保源流结束时尚未落盘的尾部也得到验证。
  await writeFile(join(root, 'install.cjs'), `
    const assert = require('node:assert/strict')
    const fs = require('node:fs')
    const installer = require('@mapbox/node-pre-gyp')
    if (process.env.FIXTURE_PRIVATE) {
      const storage = require('@mapbox/node-pre-gyp/lib/util/s3_setup.js')
      storage.get_s3 = () => ({ getObject(options, done) {
        assert.equal(options.Bucket, 'fixture')
        done(null, { Body: fs.readFileSync('build/stage/sample.tgz') })
      } })
    }
    const job = new installer.Run({ argv: [process.execPath, 'node-pre-gyp'] })
    let calls = 0
    job.commands.install([], error => {
      assert.equal(++calls, 1)
      if (error) {
        console.error(error.code, error.message)
        process.exitCode = 1
        return
      }
      assert.ok(fs.readFileSync('binding/sample.node').equals(fs.readFileSync(process.env.FIXTURE_NATIVE)), '安装回调时原生文件应已完整写入')
    })
    process.on('beforeExit', () => assert.equal(calls, 1))
  `)
  const archive = await readFile(join(root, 'build/stage/sample.tgz'))
  const server = createServer((request, response) => {
    if (request.url === '/sample.tgz') response.end(archive)
    else if (request.url === '/interrupted/sample.tgz') {
      response.writeHead(200, { 'Content-Length': archive.length })
      response.write(archive.subarray(0, Math.floor(archive.length / 2)), () => response.destroy())
    }
    else response.writeHead(request.url === '/private/sample.tgz' ? 403 : 404).end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const http = `http://127.0.0.1:${server.address().port}/`
  function install(mirror, env = {}) {
    return run(['install.cjs'], {
      npm_config_sample_binary_host_mirror: mirror, FIXTURE_NATIVE: native.filename, FIXTURE_PRIVATE: '',
      HTTP_PROXY: '', http_proxy: '', npm_config_proxy: '', ...env,
    })
  }
  const mirror = join(root, '本地 归档')
  await mkdir(mirror)
  await writeFile(join(mirror, 'sample.tgz'), archive)
  const local = pathToFileURL(join(mirror, '/')).href
  await rm(binding, { recursive: true })
  await install(local)
  await rm(binding, { recursive: true })
  await mkdir(join(binding, '@assets'), { recursive: true })
  await writeFile(join(binding, '@assets/existing.txt'), '原有文件')
  await assert.rejects(install(http + 'interrupted/'), error => error.code === 1 && !/AssertionError/.test(error.stderr))
  assert.deepEqual(await readdir(binding), ['@assets'])
  await install(http)
  assert.equal(await readFile(join(binding, '@assets/data.txt'), 'utf8'), '原生模块附属文件')
  assert.equal(await readFile(join(binding, '@assets/existing.txt'), 'utf8'), '原有文件')
  await assert.rejects(install(http + 'interrupted/', { npm_config_update_binary: 'true' }))
  assert.deepEqual(await readFile(binary), expected)
  await rm(binding, { recursive: true })
  await install(http + 'private/', { FIXTURE_PRIVATE: '1', AWS_ACCESS_KEY_ID: 'fixture', AWS_SECRET_ACCESS_KEY: 'fixture' })
  const { fileList } = await fromNitro('@vercel/nft').nodeFileTrace([join(root, 'index.cjs')], { base: root, processCwd: root })
  assert.ok(fileList.has('binding/sample.node'), '构建追踪结果应包含实际加载的原生模块')
  await rm(binding, { recursive: true })
  await assert.rejects(install(http + 'missing/'), error => error.code === 1 && /404/.test(error.stderr))
  // 主模块无法替换时，先前已经合入的附属文件也必须还原。
  await writeFile(join(binding, 'support.dat'), '旧版附属文件')
  await mkdir(binary, { recursive: true })
  await writeFile(join(binary, 'keep'), '')
  await assert.rejects(install(local, { npm_config_update_binary: 'true' }), error =>
    error.code === 1 && /ENOTEMPTY|EEXIST|EISDIR|EPERM/.test(error.stderr) && !/AssertionError/.test(error.stderr))
  assert.equal(await readFile(join(binding, 'support.dat'), 'utf8'), '旧版附属文件')
  assert.deepEqual((await readdir(binding)).sort(), ['sample.node', 'support.dat'])
})
