import { execFileSync } from 'node:child_process'
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const projectRoot = resolve(import.meta.dirname, '..')
const consumerRoot = await mkdtemp(join(tmpdir(), 'modulify-git-toolkit-consumer-'))
const cache = join(consumerRoot, 'npm-cache')

try {
  const output = execFileSync('npm', [
    'pack', '--ignore-scripts', '--pack-destination', consumerRoot, '--cache', cache, '--json',
  ], { cwd: projectRoot, encoding: 'utf8' })
  const [archive] = JSON.parse(output)
  await writeFile(join(consumerRoot, 'package.json'), '{"private":true}\n')
  execFileSync('npm', [
    'install', '--offline', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund',
    '--package-lock=false', '--cache', cache, join(consumerRoot, archive.filename),
  ], { cwd: consumerRoot, stdio: 'inherit' })

  const installedPackage = join(consumerRoot, 'node_modules', archive.name)
  await Promise.all([
    'dist/index.d.ts', 'dist/git.d.ts', 'dist/shell.d.ts', 'dist/stream.d.ts',
    'types/arg.d.ts', 'types/git.d.ts', 'CHANGELOG.md',
  ].map(file => access(join(installedPackage, file))))

  const consumerScript = join(consumerRoot, 'consumer.mjs')
  await writeFile(consumerScript, `
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const entries = {
  '': ['GitClient', 'GitCommander'],
  '/git': ['GitClient', 'GitCommander'],
  '/shell': ['Runner'],
  '/stream': ['AsyncStream', 'TextStream'],
}

for (const [subpath, exports] of Object.entries(entries)) {
  const id = ${JSON.stringify(archive.name)} + subpath
  const esm = await import(id)
  const cjs = require(id)
  for (const name of exports) {
    assert.equal(typeof esm[name], 'function', id + ' ESM ' + name)
    assert.equal(typeof cjs[name], 'function', id + ' CommonJS ' + name)
  }
}
`)
  execFileSync(process.execPath, [consumerScript], { cwd: consumerRoot, stdio: 'inherit' })
  console.log('Packed ESM and CommonJS entry points passed.')

  const consumerTypes = join(consumerRoot, 'consumer.mts')
  await writeFile(consumerTypes, `
export type { GitLogOptions } from '${archive.name}/types/git'
export type { GitLogOptions as ExplicitGitLogOptions } from '${archive.name}/types/git.d.ts'
export type { AsyncStream } from '${archive.name}/stream'
`)
  for (const [module, resolution] of [['ESNext', 'Bundler'], ['NodeNext', 'NodeNext']]) {
    execFileSync('yarn', [
      'tsc', '--ignoreConfig', '--strict', '--noEmit', '--skipLibCheck',
      '--module', module, '--moduleResolution', resolution, consumerTypes,
    ], { cwd: projectRoot, stdio: 'inherit' })
  }
  console.log('Packed TypeScript entry points passed with Bundler and NodeNext resolution.')
} finally {
  await rm(consumerRoot, { recursive: true, force: true })
}
