// Run locally in a trusted checkout, never in CI. No dependencies or network.
import { generateKeyPairSync } from 'node:crypto'
import { realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const target = process.argv[2]
if (process.argv.length !== 3 || !target?.endsWith('.pem') || process.env.CI || process.env.GITHUB_ACTIONS) {
  throw new Error('Run locally: node scripts/market-key.mjs <private-directory-outside-repository>/market.pem')
}
const repo = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const folder = realpathSync(dirname(resolve(target)))
const rel = relative(repo, folder)
if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) {
  throw new Error('Choose a private directory outside the market repository')
}
const file = join(folder, basename(target))
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 })
console.log('Private key saved. Keep it offline and back it up securely.')
console.log('LANQIN_THEME_CATALOG_PUBLIC_KEY=' + pub)
