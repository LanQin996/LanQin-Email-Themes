import { execFileSync } from 'node:child_process'
import { appendFileSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { checkBundle, digest, requireThat as check } from './bytes.mjs'
import { build, hostCommit, signIndex, transition, verifyIndex } from './catalog.mjs'
import { github } from './github.mjs'
import { checkPR, committedTree, previousCommit, workingTree } from './source.mjs'

const string = { type: 'string' }
const boolean = { type: 'boolean' }
const { positionals, values: opts } = parseArgs({
  allowPositionals: true,
  options: { base: string, candidate: string, host: string, sequence: string,
    expected: string, release: boolean, bootstrap: boolean },
})
const [command] = positionals
const env = process.env
const trusted = env.LANQIN_THEME_CATALOG_PUBLIC_KEY

function output(name, value) {
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, name + '=' + value + '\n')
}

function save(file, data) {
  mkdirSync('dist', { recursive: true })
  check(lstatSync('dist').isDirectory(), 'Invalid output directory')
  const path = 'dist/' + file
  const stat = lstatSync(path, { throwIfNoEntry: false })
  check(!stat || (stat.isFile() && stat.nlink === 1), 'Unsafe output path')
  writeFileSync(path, data)
}

function localOfficial(root, item) {
  const path = hostCommit + ':apps/api/internal/app/market/' + item.themeId + '-1.0.0.'
  const read = ext => execFileSync('git', ['-C', root, 'cat-file', 'blob', path + ext])
  checkBundle(item, read('zip'), read('pub'))
}

async function main() {
  check(positionals.length === 1 && ['validate', 'build', 'sign', 'verify', 'restore', 'published'].includes(command),
    'Usage: node scripts/market.mjs validate|build|sign|verify|restore|published')
  check(!opts.candidate || (opts.base && command === 'validate'), 'Candidate validation requires --base')
  check(!opts.bootstrap || opts.release, 'Bootstrap requires --release')
  check(!opts.release || (command === 'build' && !opts.host && !opts.base && !opts.sequence),
    'Release builds require online verification and automatic sequencing')
  const api = github(fetch, opts.release ? env.MARKET_READ_TOKEN : undefined)
  if (opts.candidate) checkPR(opts.base, opts.candidate)
  const state = opts.candidate ? committedTree(opts.candidate) : workingTree()
  if (command === 'validate' || command === 'build') {
    let previous = 0
    let before = opts.base && committedTree(opts.base)
    if (opts.release) {
      const latest = await api.latest()
      before = previousCommit(latest, opts.bootstrap)
      if (before) {
        previous = verifyIndex(before, latest.bytes, latest.signature, trusted)
        check(latest.tag === 'market-' + previous, 'Release tag/sequence mismatch')
      }
    }
    if (before) transition(before, state)
    const sequence = opts.sequence ? Number(opts.sequence) : Math.max(Math.floor(Date.now() / 1000), previous + 1)
    const bytes = build(state, sequence, previous)
    for (const item of state.items) {
      if (item.source === 'official') {
        if (opts.host) localOfficial(opts.host, item)
        else await api.official(item)
      } else {
        if (state.revoked.includes(item.id)) continue
        if (opts.candidate && before.items.some(old => old.id === item.id)) continue
        await api.community(item)
      }
      console.log('Verified:', item.themeId, item.version, item.id)
    }
    if (command === 'build') {
      save('index.json', bytes)
      output('sequence', sequence)
      output('sha256', digest(bytes))
      console.log('dist/index.json', sequence, digest(bytes))
    }
    return
  }
  if (command === 'published') {
    const latest = await api.latest()
    check(latest && latest.commit === env.GITHUB_SHA && latest.tag === 'market-' + opts.sequence &&
      digest(latest.bytes) === opts.expected, 'Published release differs from reviewed build')
    check(verifyIndex(state, latest.bytes, latest.signature, trusted) === Number(opts.sequence), 'Wrong sequence')
    console.log('Verified published catalog:', latest.tag)
    return
  }
  // Protected signing and publication jobs independently reconstruct the
  // exact approved bytes. No archive handling, downloads or PR code here.
  const bytes = opts.expected ? build(state, Number(opts.sequence)) : readFileSync('dist/index.json')
  if (opts.expected) check(digest(bytes) === opts.expected, 'Reviewed index hash mismatch')
  if (command === 'sign') {
    const signature = signIndex(state, bytes, env.LANQIN_THEME_CATALOG_PRIVATE_KEY, trusted)
    save('index.sig', signature)
    output('signature', signature.trim())
    console.log('Signed', digest(bytes))
  } else {
    const signature = command === 'restore' ? env.MARKET_SIGNATURE + '\n' : readFileSync('dist/index.sig', 'utf8')
    verifyIndex(state, bytes, signature, trusted)
    if (command === 'restore') {
      save('index.json', bytes)
      save('index.sig', signature)
    }
    console.log('Verified', digest(bytes))
  }
}

main().catch(error => {
  console.error('Market check failed:', error.message)
  process.exitCode = 1
})
