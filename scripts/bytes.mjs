import { createHash, createPublicKey, verify } from 'node:crypto'
import { isUtf8 } from 'node:buffer'
import { isDeepStrictEqual } from 'node:util'
import { crc32, inflateRawSync } from 'node:zlib'

export const MiB = 1 << 20
export const digest = bytes => createHash('sha256').update(bytes).digest('hex')

export function requireThat(condition, reason) {
  if (!condition) throw new Error(reason)
}

export function exactKeys(value, keys) {
  requireThat(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)),
  'Unexpected or missing JSON fields')
}

// JSON.parse collapses duplicate names, including escaped equivalents. Count
// lexical keys before comparing with the surviving members of the parsed tree.
export function parse(bytes, limit = MiB) {
  requireThat(bytes.length <= limit && isUtf8(bytes), 'Invalid UTF-8 or oversized JSON')
  const text = bytes.toString('utf8')
  let result
  try { result = JSON.parse(text) } catch { throw new Error('Malformed JSON') }
  let count = 0
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|-?\d+(?:\.\d+)?(?:[Ee][-+]?\d+)?/g)) {
    if (token.endsWith(':')) count++
    if (!token.startsWith('"')) {
      requireThat(/^(0|[1-9]\d*)$/.test(token) && Number.isSafeInteger(Number(token)), 'Invalid integer')
    }
  }
  function visit(value, depth) {
    requireThat(depth <= 6, 'JSON too deeply nested')
    if (typeof value === 'string') requireThat(value.isWellFormed(), 'Invalid Unicode')
    if (!value || typeof value !== 'object') return
    if (!Array.isArray(value)) count -= Object.keys(value).length
    for (const child of Object.values(value)) visit(child, depth + 1)
  }
  visit(result, 0)
  requireThat(count === 0, 'Duplicate JSON key')
  return result
}

export function base64(text, size) {
  requireThat(typeof text === 'string', 'Expected Base64 text')
  const bytes = Buffer.from(text, 'base64')
  requireThat(bytes.length === size && bytes.toString('base64') === text, 'Invalid Base64')
  return bytes
}

export function publicKey(text) {
  const der = base64(text, 44)
  const key = createPublicKey({ key: der, type: 'spki', format: 'der' })
  requireThat(key.asymmetricKeyType === 'ed25519' &&
    key.export({ type: 'spki', format: 'der' }).equals(der), 'Expected an Ed25519 SPKI')
  return key
}

// Accept the SDK's small, single-disk ZIP subset. No extraction, paths,
// data descriptors, extra fields, ZIP64, encryption or executable imports.
function readArchive(zip) {
  const limits = new Map([['theme.json', 4096], ['theme.mjs', 2 * MiB], ['theme.sig', 64]])
  const files = new Map()
  const end = zip.length - 22
  const u16 = offset => zip.readUInt16LE(offset)
  const u32 = offset => zip.readUInt32LE(offset)
  requireThat(zip.length <= MiB && end >= 0 && u32(end) === 0x06054b50 &&
    u32(end + 4) === 0 && u16(end + 8) === 3 && u16(end + 10) === 3 &&
    u16(end + 20) === 0, 'Invalid ZIP directory')
  const start = u32(end + 16)
  requireThat(start + u32(end + 12) === end, 'Invalid ZIP bounds')
  let local = 0
  let central = start
  for (let i = 0; i < 3; i++) {
    requireThat(central + 46 <= end && u32(central) === 0x02014b50 &&
      u32(central + 42) === local && u16(central + 30) === 0 &&
      u16(central + 32) === 0 && u16(central + 34) === 0, 'Unexpected ZIP entry')
    const mode = u32(central + 38)
    const flags = u16(central + 8)
    const method = u16(central + 10)
    requireThat((mode & 0x18) === 0 && [0, 8].includes(mode >>> 28) &&
      (flags & ~0x806) === 0 && [0, 8].includes(method), 'Unsupported ZIP mode')
    const size = u32(central + 24)
    const length = u16(central + 28)
    const name = zip.subarray(central + 46, central + 46 + length).toString('latin1')
    const limit = limits.get(name)
    requireThat(limit && !files.has(name) && size > 0 && size <= limit, 'Invalid ZIP name or size')
    const offset = local + 30 + length
    const next = offset + u32(central + 20)
    requireThat(next <= start && u32(local) === 0x04034b50 &&
      zip.subarray(local + 4, local + 30).equals(zip.subarray(central + 6, central + 32)) &&
      zip.subarray(local + 30, offset).toString('latin1') === name, 'Mismatched ZIP headers')
    const compressed = zip.subarray(offset, next)
    let bytes = compressed
    if (method === 8) {
      const result = inflateRawSync(compressed, { maxOutputLength: size, info: true })
      requireThat(result.engine.bytesWritten === compressed.length, 'Trailing compressed data')
      bytes = result.buffer
    }
    requireThat(bytes.length === size && crc32(bytes) === u32(central + 16), 'ZIP integrity failure')
    files.set(name, bytes)
    local = next
    central += 46 + length
  }
  requireThat(central === end && local === start, 'Extra ZIP data')
  return files
}

export function checkBundle(item, zip, pub) {
  requireThat(digest(zip) === item.sha256, 'ZIP SHA-256 mismatch')
  requireThat(pub.length <= 256 && pub.toString('utf8').replace(/\r?\n$/, '') === item.publicKey,
    'Publisher .pub mismatch')
  const files = readArchive(zip)
  const manifest = files.get('theme.json')
  const module = files.get('theme.mjs')
  const signature = files.get('theme.sig')
  const message = Buffer.concat([Buffer.from('lanqin-react-theme\n' + digest(module) + '\n'), manifest])
  requireThat(isUtf8(module) && signature.length === 64 &&
    verify(null, message, publicKey(item.publicKey), signature), 'Invalid theme signature or encoding')
  requireThat('zip-' + digest(Buffer.concat([message, signature])).slice(0, 40) === item.id,
    'Content ID mismatch')
  const { themeId, version, name, surfaces } = item
  requireThat(isDeepStrictEqual(parse(manifest), { format: 'lanqin-react', themeId, version, name, surfaces }),
    'Signed theme.json disagrees with submission')
}
