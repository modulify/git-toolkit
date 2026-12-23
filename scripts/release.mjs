import { Client } from '@modulify/conventional-git'

import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readFile, writeFile } from 'node:fs/promises'

import {
  createChangelogCapacitor,
  renderChangelog,
  writeChangelog,
} from '@modulify/conventional-changelog'

import {
  createRecommendationAnalyzer,
  resolveNextVersion,
} from '@modulify/conventional-bump'

const { values: { dry, 'release-as': releaseAs, prerelease } } = parseArgs({
  options: {
    dry: { type: 'boolean' },
    'release-as': { type: 'string' },
    prerelease: { type: 'string' },
  },
})

if (releaseAs !== undefined && !['major', 'minor', 'patch'].includes(releaseAs)) {
  throw new Error(`Invalid release type: ${releaseAs}`)
}
if (prerelease !== undefined && !['alpha', 'beta', 'rc'].includes(prerelease)) {
  throw new Error(`Invalid prerelease channel: ${prerelease}`)
}

const cwd = resolve(import.meta.dirname, '..')

const manifestPath = join(cwd, 'package.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

const history = new Client({ cwd })
const git = history.git.cmd

const head = await git.revParse('HEAD')

const previousTag = `v${manifest.version}`

if (!(await git.exec('tag', ['--merged', head, '--list', previousTag])).trim()) {
  throw new Error(`Expected ${previousTag} to be reachable from HEAD`)
}

const { results } = await history.traverse({
  fromTag: `refs/tags/${previousTag}`,
  toRef: head,
  traversers: [createRecommendationAnalyzer({ strict: true }), createChangelogCapacitor()],
})

const { version } = resolveNextVersion(manifest.version, {
  recommendation: results.get('recommendation'),
  type: releaseAs,
  prerelease,
  preMajor: !releaseAs && manifest.version.startsWith('0.'),
})

if (version === manifest.version) {
  console.log(`No release-worthy commits since ${previousTag}.`)
  process.exit(0)
}

const tag = `v${version}`
if ((await git.exec('tag', ['--list', tag])).trim()) {
  throw new Error(`Tag ${tag} already exists`)
}

// Separate highlight headings from the first list item in the rendered Markdown.
const changes = renderChangelog(version, {
  notes: results.get('changelog'),
  url: manifest.repository.url,
  context: {
    previousTag,
    currentTag: tag,
    linkCompare: true,
    date: new Date().toISOString().slice(0, 10),
  },
}).replace(/^(### ⚠ [^\n*]+)\* /gm, '$1\n\n* ')

console.log(`${manifest.version} -> ${version} (${tag})`)

if (dry) {
  console.log(changes)
} else {
  const status = await git.exec('status', ['--porcelain'])
  if (status.trim() || (await git.revParse('HEAD')) !== head) {
    throw new Error('Run the release from a clean worktree with a stable HEAD')
  }

  await writeFile(manifestPath, `${JSON.stringify({ ...manifest, version }, null, 2)}\n`)
  await writeChangelog(changes, { file: join(cwd, 'CHANGELOG.md') })
  await git.commit({ files: ['package.json', 'CHANGELOG.md'], message: `chore: Released ${tag}` })
  await git.tag({ name: tag, message: `Release ${tag}` })
}
