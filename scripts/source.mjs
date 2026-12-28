import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { parse, requireThat as check } from './bytes.mjs'
import { entryPath, inventory } from './catalog.mjs'

const manifest = /^(community|official)\/[a-z0-9-]{1,48}\/[0-9.]{5,32}\/manifest\.json$/
const roots = ['community', 'official']
const git = (...args) => execFileSync('git', args, { maxBuffer: 2 ** 20, stdio: ['ignore', 'pipe', 'pipe'] })
const revision = sha => check(/^[0-9a-f]{40}$/.test(sha), 'Expected a full commit SHA')
const limit = 16384

function collect(files) {
  const entries = []
  let revoked
  for (const [path, data] of files) {
    const value = parse(data, limit)
    if (path === 'revoked.json') {
      revoked = value
    } else {
      check(manifest.test(path) && path === entryPath(value), 'Unexpected file or manifest path mismatch')
      entries.push(value)
    }
  }
  return inventory(entries, revoked)
}

export function workingTree() {
  const files = new Map()
  function walk(path) {
    const stat = lstatSync(path)
    if (stat.isDirectory()) {
      check(path.split('/').length <= 3, 'Unexpected directory')
      for (const name of readdirSync(path)) walk(path + '/' + name)
    } else {
      check(stat.isFile() && stat.size <= limit && files.size < 513, 'Invalid file type, size or count')
      files.set(path, readFileSync(path))
    }
  }
  for (const root of roots) {
    if (readdirSync('.').includes(root)) walk(root)
  }
  walk('revoked.json')
  return collect(files)
}

// Read the PR merge tree as inert Git blobs. No checkout, worktree filters,
// submodules, package manager, hooks or scripts from the candidate.
export function committedTree(sha) {
  revision(sha)
  const files = new Map()
  const tree = git('ls-tree', '-rlz', sha, '--', ...roots, 'revoked.json').toString().split('\0')
  for (const row of tree.filter(Boolean)) {
    const match = /^100644 blob ([0-9a-f]{40}) +(\d+)\t([^\r\n\t]+)$/.exec(row)
    check(match && Number(match[2]) <= limit && files.size < 513, 'Only small regular data files are allowed')
    const path = match[3]
    check(!files.has(path) && (manifest.test(path) || path === 'revoked.json'), 'Unexpected catalog path')
    files.set(path, git('cat-file', 'blob', match[1]))
  }
  return collect(files)
}

export function checkPR(base, candidate) {
  revision(base)
  revision(candidate)
  const paths = git('diff', '--no-ext-diff', '--no-renames', '--name-only', '-z', base, candidate, '--')
    .toString().split('\0').filter(Boolean)
  if (paths.some(path => /^community(\/|$)/i.test(path))) {
    check(paths.length === 1 && manifest.test(paths[0]) &&
      git('diff', '--no-ext-diff', '--diff-filter=A', '--name-only', '-z', base, candidate, '--')
        .toString() === paths[0] + '\0', 'A submission PR must only add one community manifest')
  }
  if (paths.includes('revoked.json')) check(paths.length === 1, 'Submit revocations separately')
}

export function previousCommit(latest, bootstrap) {
  const tags = git('tag', '--list', 'market-*').toString().trim().split('\n').filter(Boolean)
  if (bootstrap) {
    check(!latest && !tags.length, 'Bootstrap is only valid before the first publication')
    return null
  }
  check(latest && tags.includes(latest.tag) &&
    tags.every(t => /^market-[1-9]\d*$/.test(t) && Number(t.slice(7)) <= Number(latest.tag.slice(7))),
  'Missing latest release, unknown tag or release rollback')
  revision(latest.commit)
  check(git('rev-parse', 'refs/tags/' + latest.tag + '^{commit}').toString().trim() === latest.commit,
    'Release tag changed')
  git('merge-base', '--is-ancestor', latest.commit, 'HEAD')
  return committedTree(latest.commit)
}
