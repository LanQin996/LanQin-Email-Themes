import { isDeepStrictEqual } from 'node:util'
import { createPrivateKey, sign, verify } from 'node:crypto'
import { base64, digest, exactKeys, MiB, parse, publicKey, requireThat as check } from './bytes.mjs'

export const host = 'LanQin996/LanQin-Email'
export const market = host + '-Themes'
export const hostCommit = '1d60eb47e20aac8a8238124dbda6332ec0b67cc8'
const pins = new Map([
  ['folio', '7c03c56085194d407b3924280960a0a6cbdcc2aef22894d30dfd2044ef474865'],
  ['grove', 'e8805eb1a5f16ff7a5f6207a61d19236e40e6deb5750de382556cb5d2c18efa5'],
])
const reserved = new Set(['classic', 'workbench', 'minimal', 'ink', ...pins.keys()])
const labels = ['经典主题', '經典主題', '工作台主题', '工作台主題', '极简收件箱', '極簡收件匣',
  '墨笺', '墨箋', '墨笺主题', '墨箋主題', 'Classic Theme', 'Workbench Theme', 'Minimal Inbox', 'Ink Theme']
const fields = ['id', 'themeId', 'name', 'version', 'surfaces', 'author', 'repo', 'tag', 'assetId',
  'sha256', 'publicKey', 'license', 'minSdk', 'sourceCommit', 'changelog', 'source']
const locales = ['zh-CN', 'zh-TW', 'en']
const contentID = /^zip-[0-9a-f]{40}$/
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const repo = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}$/
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{Cf}]+/gu, '')
const project = (object, keys) => Object.fromEntries(keys.map(key => [key, object[key]]))

function text(value, limit) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 &&
    Buffer.byteLength(value) <= limit && !/[\p{Cc}\p{Cf}]/u.test(value)
}

export function validateItem(raw) {
  exactKeys(raw, fields)
  exactKeys(raw.name, locales)
  const item = project(raw, fields)
  item.name = project(item.name, locales)
  const { id, themeId, version, name, surfaces, author, source } = item
  check(text(id, 44) && contentID.test(id), 'Invalid content ID')
  check(text(themeId, 48) && /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(themeId) &&
    !contentID.test(themeId), 'Invalid themeId')
  check(text(version, 32) && stable.test(version) && version.split('.').every(n => +n <= 2147483647),
    'Expected a stable version')
  check(Object.values(name).every(v => text(v, 192) && normalize(v)), 'Invalid localized name')
  check(Array.isArray(surfaces) && surfaces.length > 0 && surfaces.length <= 2 &&
    new Set(surfaces).size === surfaces.length && surfaces.every(s => ['front', 'admin'].includes(s)),
  'Invalid surfaces')
  check(text(author, 96) && normalize(author) && text(item.changelog, 1024) &&
    text(item.license, 64) && /^[a-zA-Z0-9][a-zA-Z0-9.+-]*$/.test(item.license), 'Invalid listing metadata')
  check(text(item.repo, 140) && repo.test(item.repo), 'Invalid repository')
  check(text(item.sha256, 64) && /^[0-9a-f]{64}$/.test(item.sha256) &&
    text(item.sourceCommit, 40) && /^[0-9a-f]{40}$/.test(item.sourceCommit), 'Invalid hash')
  check(item.minSdk === '1.0.0', 'Unsupported SDK')
  publicKey(item.publicKey)
  if (source === 'official') {
    // Pin every field, not just the label. Reordered JSON keys are immaterial.
    check(pins.get(themeId) === digest(JSON.stringify(item)), 'Unrecognized official package')
  } else {
    check(source === 'community' && !reserved.has(themeId) && !['lanqin', 'lanqin996', 'lanqinemail']
      .includes(normalize(author)) && ![host, market].some(r => r.toLowerCase() === item.repo.toLowerCase()),
    'Reserved identity or invalid source')
    check(Number.isSafeInteger(item.assetId) && item.assetId > 0 && item.tag === 'v' + version,
      'Expected a ZIP asset ID and v<version> release tag')
  }
  return item
}

export function entryPath(item) {
  return [item.source, item.themeId, item.version, 'manifest.json'].join('/')
}

function claim(map, key, identity, reason) {
  check(!map.has(key) || map.get(key) === identity, reason)
  map.set(key, identity)
}

export function inventory(entries, revoked) {
  check(Array.isArray(revoked) && revoked.length <= 256 &&
    revoked.every(id => typeof id === 'string' && contentID.test(id)) &&
    new Set(revoked).size === revoked.length, 'Invalid or duplicate revocation')
  const items = entries.map(validateItem)
  const ids = new Set()
  const versions = new Set()
  const hashes = new Set()
  const assets = new Set()
  const publishers = new Map()
  const authors = new Map()
  const keys = new Map()
  const names = new Map([...reserved, ...labels].map(name => [normalize(name), 'reserved']))
  for (const item of items) {
    const { id, themeId, version, assetId, sha256, publicKey, repo, author } = item
    const key = themeId + '@' + version
    check(!ids.has(id) && !versions.has(key) && !hashes.has(sha256) &&
      (!assetId || !assets.has(assetId)), 'Duplicate ID, version, ZIP or release asset')
    ids.add(id)
    versions.add(key)
    hashes.add(sha256)
    assets.add(assetId)
    const owner = repo.split('/')[0].toLowerCase()
    claim(publishers, themeId, JSON.stringify([repo, author, publicKey]), 'Theme publisher changed')
    claim(authors, normalize(author), owner, 'Author impersonation')
    claim(keys, publicKey, owner, 'Publisher key reused by a different account')
    for (const label of [themeId, ...Object.values(item.name)]) {
      claim(names, normalize(label), item.source === 'official' ? 'reserved' : themeId,
        'Reserved or duplicate theme name')
    }
  }
  for (const id of pins.keys()) check(versions.has(id + '@1.0.0'), 'Missing official listing')
  check(revoked.every(id => ids.has(id)), 'Unknown revocation; retain the original manifest')
  return { items: items.sort((a, b) => entryPath(a) < entryPath(b) ? -1 : 1), revoked: [...revoked].sort() }
}

export function transition(before, after) {
  const byID = new Map(after.items.map(item => [item.id, item]))
  for (const item of before.items) {
    check(isDeepStrictEqual(item, byID.get(item.id)), 'Published manifests cannot be removed or changed')
  }
  check(before.revoked.every(id => after.revoked.includes(id)), 'Revocations cannot be undone')
}

export function build(state, sequence, previous = 0) {
  check(Number.isSafeInteger(sequence) && sequence > previous && sequence > 0, 'Sequence must increase')
  const { revoked } = state
  const items = state.items.filter(item => !revoked.includes(item.id))
  const bytes = Buffer.from(JSON.stringify({ format: 'lanqin-market', sequence, items, revoked }) + '\n')
  check(items.length <= 256 && bytes.length <= MiB, 'Catalog too large')
  return bytes
}

// Reconstruct from reviewed source for both signing and verification. This
// also binds excluded versions to their retained manifests via transition().
export function checkIndex(state, bytes) {
  const index = parse(bytes)
  check(bytes.equals(build(state, index.sequence)), 'Index does not match reviewed manifests')
  return index.sequence
}

export function verifyIndex(state, bytes, encoded, trusted) {
  const signature = base64(encoded.replace(/\r?\n$/, ''), 64)
  check(verify(null, bytes, publicKey(trusted), signature), 'Invalid market signature')
  return checkIndex(state, bytes)
}

export function signIndex(state, bytes, secret, trusted) {
  checkIndex(state, bytes)
  check(typeof secret === 'string' && secret.startsWith('-----BEGIN PRIVATE KEY-----'),
    'Expected a PKCS#8 PEM private key')
  const key = createPrivateKey(secret)
  check(key.asymmetricKeyType === 'ed25519', 'Expected an Ed25519 signing key')
  check(!state.items.some(item => item.publicKey === trusted), 'Market and publisher keys must be distinct')
  const encoded = sign(null, bytes, key).toString('base64') + '\n'
  verifyIndex(state, bytes, encoded, trusted)
  return encoded
}
