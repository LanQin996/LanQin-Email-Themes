import { checkBundle, digest, MiB, requireThat as check } from './bytes.mjs'
import { host, hostCommit, market } from './catalog.mjs'

const storage = new Set(['release-assets.githubusercontent.com', 'objects.githubusercontent.com'])
const metadata = 'application/vnd.github+json'
const binary = 'application/octet-stream'

// Only construct paths from validated identifiers. Never follow a URL from
// a manifest or Release body. Storage redirects receive no credentials.
export function github(request = fetch, token = '') {
  async function get(path, accept, limit, missingOK = false) {
    let url = new URL('https://api.github.com/repos/' + path)
    const signal = AbortSignal.timeout(20000)
    for (let hops = 0; hops <= 2; hops++) {
      const headers = { accept, 'user-agent': 'LanQin-Market-Review' }
      if (!hops && token) headers.authorization = 'Bearer ' + token
      let response
      try {
        response = await request(url, { headers, signal, redirect: 'manual' })
      } catch {
        throw new Error('GitHub download failed')
      }
      if (response.status === 404 && missingOK && !hops) return null
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel()
        check(accept === binary, 'Unexpected metadata redirect')
        url = new URL(response.headers.get('location'), url)
        check(url.protocol === 'https:' && !url.username && !url.password && storage.has(url.host),
          'Disallowed asset redirect')
        continue
      }
      check(response.status === 200 && response.body, 'GitHub request failed: HTTP ' + response.status)
      check(Number(response.headers.get('content-length')) <= limit, 'GitHub response too large')
      const chunks = []
      let count = 0
      for await (const part of response.body) {
        count += part.length
        check(count <= limit, 'GitHub response too large')
        chunks.push(part)
      }
      return Buffer.concat(chunks)
    }
    throw new Error('Too many redirects')
  }

  async function json(path, missingOK) {
    const bytes = await get(path, metadata, 2 * MiB, missingOK)
    if (!bytes) return null
    try { return JSON.parse(bytes.toString('utf8')) } catch { throw new Error('Invalid GitHub response') }
  }

  async function asset(repo, file, limit) {
    check(file?.state === 'uploaded' && Number.isSafeInteger(file.id) && file.id > 0 &&
      Number.isSafeInteger(file.size) && file.size > 0 && file.size <= limit, 'Invalid asset metadata')
    const bytes = await get(repo + '/releases/assets/' + file.id, binary, limit)
    check(file.size === bytes.length && (file.digest == null || file.digest === 'sha256:' + digest(bytes)),
      'GitHub asset size or digest mismatch')
    return bytes
  }

  async function release(repo, tag) {
    const data = await json(repo + '/releases/' + (tag ? 'tags/' + tag : 'latest'), !tag)
    if (data === null) return null
    check(data.draft === false && data.prerelease === false && !!data.published_at &&
      (!tag || data.tag_name === tag) && Array.isArray(data.assets), 'Expected a public stable release')
    return data
  }

  async function tagCommit(repo, tag) {
    const ref = await json(repo + '/git/ref/tags/' + tag)
    check(ref.ref === 'refs/tags/' + tag, 'Incorrect tag ref')
    let target = ref.object
    for (let i = 0; target.type === 'tag' && i < 4; i++) {
      check(/^[0-9a-f]{40}$/.test(target.sha), 'Invalid tag object')
      const annotated = await json(repo + '/git/tags/' + target.sha)
      check(annotated.sha === target.sha && (i > 0 || annotated.tag === tag), 'Invalid annotated tag')
      target = annotated.object
    }
    check(target.type === 'commit' && /^[0-9a-f]{40}$/.test(target.sha), 'Expected a commit tag')
    return target.sha
  }

  async function community(item) {
    const { repo, tag, assetId } = item
    const project = await json(repo)
    check(project.full_name === repo && project.private === false && project.visibility === 'public',
      'Expected exact public repository')
    const data = await release(repo, tag)
    check(await tagCommit(repo, tag) === item.sourceCommit, 'Release tag does not point at sourceCommit')
    const files = data.assets.filter(f => f.id === assetId)
    check(files.length === 1 && /^[a-zA-Z0-9_.-]+\.zip$/.test(files[0].name), 'Missing or ambiguous ZIP asset')
    const pubs = data.assets.filter(f => /^[a-zA-Z0-9_.-]+\.pub$/.test(f.name))
    const matching = pubs.filter(f => f.name === files[0].name.slice(0, -4) + '.pub')
    const keys = matching.length ? matching : pubs
    check(keys.length === 1 && keys[0].id !== assetId, 'Missing or ambiguous .pub asset')
    const zip = await asset(repo, files[0], MiB)
    const pub = await asset(repo, keys[0], 256)
    checkBundle(item, zip, pub)
  }

  async function official(item) {
    const base = host + '/contents/apps/api/internal/app/market/' + item.themeId + '-1.0.0.'
    const raw = (ext, limit) => get(base + ext + '?ref=' + hostCommit, 'application/vnd.github.raw+json', limit)
    checkBundle(item, await raw('zip', MiB), await raw('pub', 256))
  }

  async function latest() {
    const data = await release(market)
    if (!data) return null
    const tag = data.tag_name
    check(/^market-[1-9]\d{0,15}$/.test(tag), 'Unexpected latest release tag')
    const download = (name, limit) => {
      const files = data.assets.filter(f => f.name === name)
      check(files.length === 1, 'Missing or ambiguous catalog asset')
      return asset(market, files[0], limit)
    }
    return {
      tag, commit: await tagCommit(market, tag),
      bytes: await download('index.json', MiB),
      signature: (await download('index.sig', 256)).toString('utf8'),
    }
  }

  return { community, official, latest }
}
