import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { crc32, deflateRawSync } from 'node:zlib'
import { checkBundle, digest, MiB, parse } from '../scripts/bytes.mjs'
import { build, inventory, market, signIndex, transition, validateItem, verifyIndex } from '../scripts/catalog.mjs'
import { github } from '../scripts/github.mjs'
import { workingTree } from '../scripts/source.mjs'

const official = workingTree().items.filter(item => item.source === 'official')
const catalog = (items = [], revoked = []) => inventory([...official, ...items], revoked)
const json = value => Buffer.from(JSON.stringify(value))

function identity() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    pem: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  }
}

// Synthetic SDK-shaped bytes only. No project, key, ZIP or fake listing is written to disk.
function archive(files) {
  const blocks = []
  const records = []
  let offset = 0
  for (const [filename, bytes] of Object.entries(files)) {
    const name = Buffer.from(filename)
    const compressed = deflateRawSync(bytes)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(8, 8)
    header.writeUInt32LE(crc32(bytes), 14)
    header.writeUInt32LE(compressed.length, 18)
    header.writeUInt32LE(bytes.length, 22)
    header.writeUInt16LE(name.length, 26)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50)
    record.writeUInt16LE(0x0314, 4)
    header.copy(record, 6, 4)
    record.writeUInt32LE(0x81a40000, 38)
    record.writeUInt32LE(offset, 42)
    records.push(record, name)
    blocks.push(header, name, compressed)
    offset += 30 + name.length + compressed.length
  }
  const directory = Buffer.concat(records)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(records.length / 2, 8)
  end.writeUInt16LE(records.length / 2, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...blocks, directory, end])
}

function submission(version = '1.0.0', publisher = identity(), assetId = 21) {
  const theme = { themeId: 'desk', name: { 'zh-CN': '书桌', 'zh-TW': '書桌', en: 'Desk' },
    version, surfaces: ['front'] }
  const meta = json({ format: 'lanqin-react', ...theme })
  const module = Buffer.from('throw new Error("the catalog must not execute this module")')
  const message = Buffer.concat([Buffer.from('lanqin-react-theme\n' + digest(module) + '\n'), meta])
  const signature = sign(null, message, publisher.pem)
  const files = { 'theme.json': meta, 'theme.mjs': module, 'theme.sig': signature }
  const zip = archive(files)
  const pub = Buffer.from(publisher.publicKey + '\n')
  const item = {
    ...theme, id: 'zip-' + digest(Buffer.concat([message, signature])).slice(0, 40),
    repo: 'example/desk', author: 'Example', tag: 'v' + version, assetId, sha256: digest(zip),
    publicKey: publisher.publicKey, minSdk: '1.0.0', license: 'MIT', source: 'community',
    sourceCommit: 'a'.repeat(40), changelog: 'Initial review',
  }
  return { item, zip, pub, files }
}

function remote({ item, zip, pub }, annotated = false) {
  const { repo, tag, assetId, sourceCommit } = item
  const file = (name, id, bytes) => ({ id, name, state: 'uploaded',
    size: bytes.length, digest: 'sha256:' + digest(bytes) })
  const release = { tag_name: tag, draft: false, prerelease: false, published_at: '2026-01-01',
    assets: [file('desk.zip', assetId, zip), file('desk.pub', 22, pub)] }
  const commit = { type: 'commit', sha: sourceCommit }
  const ref = { ref: 'refs/tags/' + tag, object: annotated ? { type: 'tag', sha: 'b'.repeat(40) } : commit }
  const routes = new Map([
    ['', { full_name: repo, private: false, visibility: 'public' }],
    ['/releases/tags/' + tag, release], ['/git/ref/tags/' + tag, ref],
    ['/git/tags/' + ref.object.sha, { sha: ref.object.sha, tag, object: commit }],
    ['/releases/assets/' + assetId, zip], ['/releases/assets/22', pub],
  ])
  const request = async (url, options) => {
    assert.equal(options.redirect, 'manual')
    assert.equal(url.origin, 'https://api.github.com')
    const body = routes.get(url.pathname.slice(('/repos/' + repo).length))
    if (body instanceof Response) return body
    if (!body) return new Response(null, { status: 404 })
    return new Response(Buffer.isBuffer(body) ? body : json(body))
  }
  return { request, release, ref, routes }
}

test('public submission → exact release → signed index → update → permanent revocation', async () => {
  const publisher = identity()
  const market = identity()
  const first = submission('1.0.0', publisher)
  const next = submission('1.1.0', publisher, 23)
  await github(remote(first).request).community(validateItem(first.item))
  await github(remote(next, true).request).community(validateItem(next.item))
  const initial = catalog([first.item])
  const updated = catalog([next.item, first.item])
  transition(initial, updated)
  const bytes = build(updated, 20, 19)
  const sig = signIndex(updated, bytes, market.pem, market.publicKey)
  assert.equal(verifyIndex(updated, bytes, sig, market.publicKey), 20)
  assert.deepEqual(build(catalog([first.item, next.item]), 20), bytes)
  const revoked = catalog([first.item, next.item], [first.item.id])
  transition(updated, revoked)
  const after = build(revoked, 21, 20)
  const signed = signIndex(revoked, after, market.pem, market.publicKey)
  assert.equal(verifyIndex(revoked, after, signed.trim(), market.publicKey), 21)
  assert.deepEqual(parse(after).revoked, [first.item.id])
  assert.equal(parse(after).items.length, 3)
  assert.ok(!parse(after).items.some(i => i.id === first.item.id))
  assert.throws(() => transition(revoked, updated), /undone/)
  assert.throws(() => transition(revoked, catalog([next.item])), /removed/)
  assert.throws(() => transition(initial, catalog([{ ...first.item, changelog: 'Changed' }])), /changed/)
  assert.throws(() => catalog([first.item], [first.item.id, first.item.id]), /revocation/)
})

test('latest stable Release supplies a matched, independently verified pair of assets', async () => {
  const key = identity()
  const state = catalog()
  const data = build(state, 123)
  const signature = Buffer.from(signIndex(state, data, key.pem, key.publicKey))
  const tag = 'market-123'
  const commit = 'c'.repeat(40)
  const assets = [data, signature].map((bytes, i) => ({
    name: ['index.json', 'index.sig'][i], size: bytes.length, id: i + 1,
    state: 'uploaded', digest: 'sha256:' + digest(bytes),
  }))
  const release = { tag_name: tag, draft: false, prerelease: false, published_at: '2026-01-01', assets }
  const routes = new Map([
    ['/releases/latest', release],
    ['/git/ref/tags/' + tag, { ref: 'refs/tags/' + tag, object: { type: 'commit', sha: commit } }],
    ['/releases/assets/1', data], ['/releases/assets/2', signature],
  ])
  const api = github(async url => {
    const path = '/repos/' + market
    assert.ok(url.pathname.startsWith(path))
    const body = routes.get(url.pathname.slice(path.length))
    if (!body) return new Response(null, { status: 404 })
    return new Response(Buffer.isBuffer(body) ? body : json(body))
  })
  const latest = await api.latest()
  assert.equal(latest.commit, commit)
  assert.equal(latest.tag, tag)
  assert.equal(verifyIndex(state, latest.bytes, latest.signature, key.publicKey), 123)
  assets.push(assets[0])
  await assert.rejects(api.latest(), /ambiguous/)
  assets.pop()
  release.prerelease = true
  await assert.rejects(api.latest(), /stable/)
  routes.delete('/releases/latest')
  assert.equal(await api.latest(), null)
})

test('market trust root, byte identity, sequence and size limits', () => {
  const key = identity()
  const state = catalog()
  const bytes = build(state, 7)
  const signature = signIndex(state, bytes, key.pem, key.publicKey)
  assert.throws(() => verifyIndex(state, Buffer.concat([bytes, Buffer.from(' ')]), signature, key.publicKey))
  assert.throws(() => verifyIndex(state, bytes, signature, identity().publicKey))
  assert.throws(() => signIndex(state, bytes, key.pem, identity().publicKey))
  const mixed = catalog([submission('1.0.0', key).item])
  assert.throws(() => signIndex(mixed, build(mixed, 8), key.pem, key.publicKey), /distinct/)
  for (const n of [0, -1, NaN, 0.5, Number.MAX_SAFE_INTEGER + 1, 7]) {
    assert.throws(() => build(state, n, 7))
  }
  assert.throws(() => build({ ...state, items: Array(257).fill(official[0]) }, 10))
  assert.throws(() => parse(Buffer.alloc(MiB + 1)))
  assert.throws(() => parse(Buffer.from('{"id":1,"\\u0069d":2}')), /Duplicate/)
  assert.throws(() => parse(Buffer.from('{"assetId":1.00000000000000001}')), /integer/)
})

test('reject unknown fields, impersonation and conflicting versions', () => {
  const { item } = submission()
  assert.throws(() => inventory([{ ...official[0], sha256: '0'.repeat(64) }, official[1]], []))
  for (const themeId of ['classic', 'workbench', 'minimal', 'ink', 'folio', 'grove']) {
    assert.throws(() => catalog([{ ...item, themeId }]))
  }
  for (const change of [{ extra: true }, { repo: '../invalid' }, { author: 'LanQin996' },
    { source: 'official' }, { tag: 'main' }, { minSdk: '2.0.0' }, { assetId: 0 },
    { name: { ...item.name, en: 'ＦＯＬＩＯ' } }, { surfaces: ['front', 'front'] }]) {
    assert.throws(() => catalog([{ ...item, ...change }]))
  }
  assert.throws(() => catalog([item, item]), /Duplicate/)
  assert.throws(() => catalog([item, submission('2.0.0', identity(), 23).item]), /publisher/)
})

test('reject changed commit, asset metadata, publication state and publisher bytes', async () => {
  const bundle = submission()
  for (const mutate of [
    m => { m.ref.object.sha = 'f'.repeat(40) },
    m => { m.routes.get('').private = true },
    m => { m.release.draft = true },
    m => { m.release.prerelease = true },
    m => { m.release.tag_name = 'v9.9.9' },
    m => { m.release.assets[0].size++ },
    m => { m.release.assets[0].id++ },
    m => { m.release.assets[0].digest = 'sha256:bad' },
    m => { m.release.assets[1].name = 'not-a-key' },
    m => { m.routes.set('/releases/assets/22', Buffer.from('bad')) },
    m => { m.routes.set('/releases/assets/21', Response.redirect('https://example.test/untrusted')) },
  ]) {
    const mock = remote(bundle)
    mutate(mock)
    await assert.rejects(github(mock.request).community(bundle.item))
  }
})

test('GitHub token is never forwarded to asset storage', async () => {
  const bundle = submission()
  const mock = remote(bundle)
  mock.routes.set('/releases/assets/21', Response.redirect('https://release-assets.githubusercontent.com/zip'))
  await github(async (url, opts) => {
    if (url.hostname === 'release-assets.githubusercontent.com') {
      assert.equal(opts.headers.authorization, undefined)
      return new Response(bundle.zip)
    }
    assert.equal(opts.headers.authorization, 'Bearer test')
    return mock.request(url, opts)
  }, 'test').community(bundle.item)
})

test('reject tampering, unsafe archive layout, bad signatures, ID and metadata mismatch', () => {
  const { item, files, pub, zip } = submission()
  const check = bytes => checkBundle({ ...item, sha256: digest(bytes) }, bytes, pub)
  assert.throws(() => checkBundle({ ...item, sha256: '0'.repeat(64) }, zip, pub), /SHA-256/)
  assert.throws(() => checkBundle({ ...item, id: 'zip-' + '0'.repeat(40) }, zip, pub), /ID/)
  assert.throws(() => checkBundle({ ...item, version: '1.1.0' }, zip, pub), /theme.json/)
  assert.throws(() => checkBundle(item, zip, Buffer.from(identity().publicKey)), /pub/)
  assert.throws(() => check(archive({ ...files, 'theme.sig': Buffer.alloc(64) })), /signature/)
  assert.throws(() => check(archive({ ...files, 'theme.mjs': Buffer.alloc(2 * MiB + 1) })))
  assert.throws(() => check(archive({ ...files, '../extra': Buffer.from('x') })))
  const central = zip.readUInt32LE(zip.length - 6)
  for (const index of [6, 30, central + 8, central + 46, central + 41]) {
    const changed = Buffer.from(zip)
    changed[index] ^= index === central + 41 ? 32 : 1
    assert.throws(() => check(changed))
  }
})
