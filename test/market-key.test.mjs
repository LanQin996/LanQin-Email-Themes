import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPublicKey } from 'node:crypto'

const run = (path, extra = {}) => spawnSync(process.execPath, ['scripts/market-key.mjs', path], {
  encoding: 'utf8', env: { ...process.env, CI: '', GITHUB_ACTIONS: '', ...extra },
})

test('local setup only prints the public key and refuses to replace the private file', t => {
  const dir = mkdtempSync(join(tmpdir(), 'market-key-test-'))
  const file = join(dir, 'test.pem')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  assert.notEqual(run('local-test.pem').status, 0)
  assert.notEqual(run(file, { CI: 'true' }).status, 0)
  const created = run(file)
  assert.equal(created.status, 0)
  assert.doesNotMatch(created.stdout + created.stderr, /BEGIN PRIVATE KEY/)
  const bytes = readFileSync(file)
  const pub = createPublicKey(bytes).export({ type: 'spki', format: 'der' }).toString('base64')
  assert.equal(created.stdout.trim().split(/\r?\n/).at(-1), 'LANQIN_THEME_CATALOG_PUBLIC_KEY=' + pub)
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o077, 0)
  assert.notEqual(run(file).status, 0)
  assert.ok(bytes.equals(readFileSync(file)))
})
