/**
 * dsh-live-markdown — host half.
 *
 * Serves the page's three JSON endpoints (workspace Markdown listing, file
 * read, mtime-guarded save) and the vendored Vditor assets the browser
 * editor needs. Every request goes through the same Connection admission
 * fence the rest of the host uses (`ctx.connection.requestRejection`), and
 * every path is resolved against the conversation's own workspace root and
 * then re-checked after `realpath`, so a crafted path can never read or
 * write outside it.
 *
 * @module dsh-live-markdown
 */
import { readFile, readdir, realpath, stat, writeFile, mkdir } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Absolute path of this package. */
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** Vendored Vditor tree (the browser loads it from `/md-live/vditor/dist/...`). */
const ASSET_ROOT = join(PACKAGE_ROOT, 'assets', 'vditor')
/** Route prefix of the whole plugin. */
const PREFIX = '/md-live'

/** Extensions the page may open (Markdown family first, plain text last). */
const OPENABLE = new Map([
  ['.md', 'markdown'],
  ['.markdown', 'markdown'],
  ['.mdown', 'markdown'],
  ['.mkd', 'markdown'],
  ['.mdx', 'markdown'],
  ['.txt', 'text'],
])

/** Image types the media route answers with (everything else is refused). */
const MEDIA_TYPES = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
  ['.avif', 'image/avif'],
  ['.bmp', 'image/bmp'],
  ['.ico', 'image/x-icon'],
  ['.svg', 'image/svg+xml'],
])

/** Largest image the media route serves (bytes). */
const MAX_MEDIA_BYTES = 32 * 1024 * 1024

/** Directory names a workspace scan never descends into. */
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', '.dsh', '.cache', '.next', '.nuxt',
  'dist', 'build', 'out', 'target', 'vendor', '__pycache__', '.venv', 'venv',
  '.idea', '.vscode', 'coverage', '.turbo', '.pnpm-store', 'Library',
])

/** Largest file the editor agrees to load (bytes). */
const MAX_READ_BYTES = 8 * 1024 * 1024
/** Largest JSON request body accepted (a save is the document itself). */
const MAX_BODY_BYTES = 32 * 1024 * 1024
/** Files a workspace scan reports at most. */
const MAX_LISTED = 500

const CONTENT_TYPES = new Map([
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
])

/** Content types of the vendored Vditor assets, by extension. */

/** Public plugin metadata. */
export const name = 'dsh-live-markdown'
/** The page is useless without the web server or the admission fence. */
export const inject = ['webServer', 'connection', 'sessions']

/**
 * The conversation's authoritative workspace root: the Host session store
 * first, the client-supplied cwd only as a fallback.
 * @param ctx - host context.
 * @param body - the parsed request body.
 * @returns an absolute candidate root ('' when nothing is known).
 */
function cwdOf(ctx, body) {
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  if (sessionId !== '') {
    try {
      const cwd = ctx.sessions?.get?.(sessionId)?.header?.cwd
      if (typeof cwd === 'string' && cwd !== '') return cwd
    } catch {
      // fall through to the client hint
    }
  }
  return typeof body.cwd === 'string' ? body.cwd : ''
}

/**
 * Whether a resolved path lives inside `root` (or is `root` itself).
 * @param root - real absolute workspace root.
 * @param target - real absolute candidate.
 * @returns true when the candidate is contained.
 */
function contained(root, target) {
  if (target === root) return true
  const rel = relative(root, target)
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

/**
 * Resolve one request path against the workspace root and fence it.
 * @param cwd - the conversation's workspace root (client supplied, revalidated here).
 * @param input - absolute path, or a workspace-relative one.
 * @returns the real absolute target plus the real workspace root.
 * @throws an Error whose message is a stable wire code.
 */
async function resolveFenced(cwd, input) {
  if (typeof cwd !== 'string' || cwd === '' || !isAbsolute(cwd)) throw new Error('bad-cwd')
  if (typeof input !== 'string' || input === '') throw new Error('bad-path')
  const root = await realpath(cwd).catch(() => resolve(cwd))
  const candidate = isAbsolute(input) ? resolve(input) : resolve(root, input)
  let real
  try {
    real = await realpath(candidate)
  } catch {
    // A missing file: fence its parent instead, so a save can create it.
    const parent = await realpath(dirname(candidate)).catch(() => dirname(candidate))
    real = join(parent, basename(candidate))
  }
  if (!contained(root, real)) throw new Error('outside-workspace')
  const ext = extname(real).toLowerCase()
  if (!OPENABLE.has(ext)) throw new Error('unsupported-type')
  return { root, target: real, ext }
}

/**
 * Read one JSON request body with a hard size cap.
 * @param req - the incoming request.
 * @returns the parsed body (an object).
 */
async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('body-too-large')
    chunks.push(chunk)
  }
  if (size === 0) return {}
  const text = Buffer.concat(chunks).toString('utf8')
  const parsed = JSON.parse(text)
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad-body')
  return parsed
}

/**
 * Write a JSON response.
 * @param res - the response.
 * @param status - HTTP status.
 * @param payload - JSON-serializable body.
 */
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/**
 * Write a plain-text failure.
 * @param res - the response.
 * @param status - HTTP status.
 * @param message - the wire code.
 */
function sendError(res, status, message) {
  sendJson(res, status, { ok: false, error: message })
}

/**
 * Reject a request the Connection service refuses (trust/auth), the exact
 * fence every other host route uses.
 * @param ctx - host context.
 * @param req - the incoming request.
 * @param res - the response.
 * @returns true when the request was already answered.
 */
function fenced(ctx, req, res) {
  const rejection = ctx.connection?.requestRejection?.(req)
  if (rejection === undefined || rejection === null) return false
  sendError(res, rejection, rejection === 403 ? 'forbidden' : 'unauthorized')
  return true
}

/**
 * Scan a workspace for openable Markdown/text files.
 * @param root - real workspace root.
 * @returns workspace-relative paths with size and mtime, newest first.
 */
async function scanWorkspace(root) {
  const found = []
  const queue = [{ dir: root, depth: 0 }]
  while (queue.length > 0 && found.length < MAX_LISTED) {
    const { dir, depth } = queue.shift()
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (found.length >= MAX_LISTED) break
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (depth >= 7 || SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
        queue.push({ dir: full, depth: depth + 1 })
        continue
      }
      if (!entry.isFile()) continue
      const ext = extname(entry.name).toLowerCase()
      if (!OPENABLE.has(ext)) continue
      let info
      try {
        info = await stat(full)
      } catch {
        continue
      }
      found.push({
        path: full,
        rel: relative(root, full),
        name: entry.name,
        size: info.size,
        mtimeMs: info.mtimeMs,
      })
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs)
  return found
}

/**
 * Resolve one image path for the media route: the same workspace fence as a
 * document read, but any image extension is allowed.
 * @param cwd - workspace root.
 * @param input - absolute or workspace-relative image path.
 * @returns the real absolute target and its content type.
 * @throws an Error whose message is a stable wire code.
 */
async function resolveMedia(cwd, input) {
  if (typeof cwd !== 'string' || cwd === '' || !isAbsolute(cwd)) throw new Error('bad-cwd')
  if (typeof input !== 'string' || input === '') throw new Error('bad-path')
  const root = await realpath(cwd).catch(() => resolve(cwd))
  const candidate = isAbsolute(input) ? resolve(input) : resolve(root, input)
  let real
  try {
    real = await realpath(candidate)
  } catch {
    throw new Error('not-found')
  }
  if (!contained(root, real)) throw new Error('outside-workspace')
  const type = MEDIA_TYPES.get(extname(real).toLowerCase())
  if (type === undefined) throw new Error('unsupported-type')
  return { target: real, type }
}

/**
 * Answer one `/md-live/media` request: an image referenced by the open
 * document, served from the workspace under the same fence as file reads.
 * @param ctx - host context (for the session cwd).
 * @param req - the incoming request.
 * @param res - the response.
 */
async function handleMedia(ctx, req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const body = {
    sessionId: url.searchParams.get('sessionId') ?? '',
    cwd: url.searchParams.get('cwd') ?? '',
    path: url.searchParams.get('path') ?? '',
  }
  const { target, type } = await resolveMedia(cwdOf(ctx, body), body.path)
  const info = await stat(target)
  if (info.size > MAX_MEDIA_BYTES) {
    res.writeHead(413, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('too large')
    return
  }
  const bytes = await readFile(target)
  res.writeHead(200, {
    'content-type': type,
    'content-length': bytes.length,
    'cache-control': 'private, max-age=60',
    'x-content-type-options': 'nosniff',
  })
  if (req.method === 'HEAD') res.end()
  else res.end(bytes)
}

/**
 * Serve one vendored asset under `/md-live/vditor/...`.
 * @param req - the incoming request.
 * @param res - the response.
 * @param pathname - the request pathname.
 */
async function serveAsset(req, res, pathname) {
  const rel = decodeURIComponent(pathname.slice(`${PREFIX}/vditor`.length)).replace(/^\/+/, '')
  const target = resolve(ASSET_ROOT, rel)
  if (!contained(ASSET_ROOT, target)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('forbidden')
    return
  }
  let body
  try {
    body = await readFile(target)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
    return
  }
  const type = CONTENT_TYPES.get(extname(target).toLowerCase()) ?? 'application/octet-stream'
  res.writeHead(200, {
    'content-type': type,
    'cache-control': 'public, max-age=86400',
    'content-length': body.length,
  })
  if (req.method === 'HEAD') res.end()
  else res.end(body)
}

/**
 * Dispatch one `/md-live/api/*` call.
 * @param req - the incoming request.
 * @param res - the response.
 * @param method - the api method name.
 */
async function handleApi(ctx, req, res, method) {
  if (req.method !== 'POST') {
    sendError(res, 405, 'method-not-allowed')
    return
  }
  const body = await readJson(req)
  if (method === 'list') {
    const cwd = cwdOf(ctx, body)
    const root = await realpath(cwd).catch(() => (cwd === '' ? '' : resolve(cwd)))
    if (root === '') {
      sendError(res, 400, 'bad-cwd')
      return
    }
    const files = await scanWorkspace(root)
    sendJson(res, 200, { ok: true, cwd: root, files })
    return
  }
  if (method === 'read') {
    const { target, ext } = await resolveFenced(cwdOf(ctx, body), body.path)
    const info = await stat(target)
    if (info.size > MAX_READ_BYTES) {
      sendError(res, 413, 'too-large')
      return
    }
    const buffer = await readFile(target)
    let content = buffer.toString('utf8')
    const crlf = content.includes('\r\n')
    if (crlf) content = content.replace(/\r\n/g, '\n')
    if (content.charCodeAt(0) === 0xfeff) content = content.slice(1)
    sendJson(res, 200, {
      ok: true,
      path: target,
      name: basename(target),
      kind: OPENABLE.get(ext),
      content,
      crlf,
      size: info.size,
      mtimeMs: info.mtimeMs,
    })
    return
  }
  if (method === 'write') {
    const { target } = await resolveFenced(cwdOf(ctx, body), body.path)
    if (typeof body.content !== 'string') {
      sendError(res, 400, 'bad-content')
      return
    }
    const expected = typeof body.expectedMtimeMs === 'number' ? body.expectedMtimeMs : null
    if (expected !== null) {
      const current = await stat(target).catch(() => null)
      if (current === null) {
        sendError(res, 409, 'missing-on-disk')
        return
      }
      if (Math.abs(current.mtimeMs - expected) > 1) {
        sendError(res, 409, 'conflict')
        return
      }
    }
    const text = body.crlf === true ? body.content.replace(/\n/g, '\r\n') : body.content
    await mkdir(dirname(target), { recursive: true }).catch(() => {})
    await writeFile(target, text, 'utf8')
    const after = await stat(target)
    sendJson(res, 200, { ok: true, path: target, size: after.size, mtimeMs: after.mtimeMs })
    return
  }
  sendError(res, 404, 'unknown-method')
}

/**
 * Plugin body: mount the API prefix and the asset prefix.
 * @param ctx - host context (webServer + connection).
 */
export function apply(ctx) {
  const apiHandler = async (req, res) => {
    if (fenced(ctx, req, res)) return
    const url = new URL(req.url ?? '/', 'http://localhost')
    const method = url.pathname.slice(`${PREFIX}/api/`.length)
    try {
      await handleApi(ctx, req, res, method)
    } catch (error) {
      const code = error instanceof Error ? error.message : String(error)
      const status = code === 'bad-cwd' || code === 'bad-path' || code === 'bad-body' || code === 'bad-content'
        ? 400
        : code === 'outside-workspace' || code === 'forbidden'
          ? 403
          : code === 'unsupported-type'
            ? 415
            : code === 'too-large' || code === 'body-too-large'
              ? 413
              : 500
      ctx.logger?.warn?.(`dsh-live-markdown: ${method} failed: ${code}`)
      if (!res.headersSent) sendError(res, status, code)
    }
  }

  const assetHandler = async (req, res) => {
    if (fenced(ctx, req, res)) return
    const url = new URL(req.url ?? '/', 'http://localhost')
    try {
      await serveAsset(req, res, url.pathname)
    } catch (error) {
      ctx.logger?.warn?.(`dsh-live-markdown: asset failed: ${String(error)}`)
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('asset error')
      }
    }
  }

  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: `${PREFIX}/api`, handler: apiHandler }),
    'dsh-live-markdown: api routes',
  )
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: `${PREFIX}/vditor`, handler: assetHandler }),
    'dsh-live-markdown: vditor assets',
  )

  const mediaHandler = async (req, res) => {
    if (fenced(ctx, req, res)) return
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('method not allowed')
      return
    }
    try {
      await handleMedia(ctx, req, res)
    } catch (error) {
      const code = error instanceof Error ? error.message : String(error)
      const status = code === 'outside-workspace' || code === 'forbidden' ? 403 : code === 'not-found' ? 404 : code === 'unsupported-type' ? 415 : 400
      if (!res.headersSent) {
        res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
        res.end(code)
      }
    }
  }
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: `${PREFIX}/media`, handler: mediaHandler }),
    'dsh-live-markdown: media route',
  )
}
