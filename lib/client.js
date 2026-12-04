/**
 * dsh-live-markdown — client half.
 *
 * Registers one `betterSidebar` tab type ("Markdown") and renders a
 * Typora-style instant-rendering Markdown page in it: a workspace file list,
 * the Vditor IR surface (vendored, offline, no CDN), a mtime-guarded save and
 * the source/instant mode switch.
 *
 * The bundle uses the DSH client module loader contract: a `factory(require)`
 * that returns its exports, so `react` resolves through the loader's module
 * graph instead of a second copy.
 *
 * @module dsh-live-markdown/client
 */
window.__ModuleLoader__.load({
  id: 'dsh-live-markdown',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const { useCallback, useEffect, useRef, useState } = React
    const h = React.createElement

    const STYLE_ID = 'dsh-live-markdown/styles'
    const SCRIPT_ID = 'dsh-live-markdown/vditor-script'
    const LINK_ID = 'dsh-live-markdown/vditor-style'

    /** The page's own styles: layout, chrome and the Vditor skin bridge. */
    const CSS = `
.tpt-root{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;width:100%;
  background:var(--dsw-alias-bg-base,var(--dsw-alias-bg-layer-1,#fff));
  color:var(--dsw-alias-label-primary,#1f2328);font-family:inherit;font-size:13px}
.tpt-bar{display:flex;align-items:center;gap:6px;padding:6px 8px;flex:none;
  border-bottom:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));
  background:var(--dsw-alias-bg-layer-1,transparent)}
.tpt-icon,.tpt-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:24px;
  border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));border-radius:6px;background:transparent;
  color:var(--dsw-alias-label-secondary,inherit);font:inherit;font-size:12px;line-height:1;cursor:pointer;
  padding:0 8px;white-space:nowrap;transition:background .12s ease,color .12s ease}
.tpt-icon{width:24px;padding:0}
.tpt-icon:hover,.tpt-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));
  color:var(--dsw-alias-label-primary,inherit)}
.tpt-icon[data-on="1"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.2));
  color:var(--dsw-alias-label-primary,inherit)}
.tpt-btn:disabled{opacity:.45;cursor:default}
.tpt-btn[data-primary="1"]{border-color:transparent;background:var(--dsw-alias-button-primary-fill,#4d6bfe);color:#fff}
.tpt-btn[data-primary="1"]:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover,#3d5bf0);color:#fff}
.tpt-title{display:flex;align-items:center;gap:6px;min-width:0;flex:1;font-size:12.5px;font-weight:600;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tpt-title span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tpt-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--dsw-alias-state-warn-primary,#d29922)}
.tpt-seg{display:inline-flex;align-items:center;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));
  border-radius:6px;overflow:hidden;height:24px;flex:none}
.tpt-seg button{height:100%;padding:0 8px;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,inherit);
  font:inherit;font-size:11.5px;cursor:pointer}
.tpt-seg button[data-on="1"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.2));color:var(--dsw-alias-label-primary,inherit)}
.tpt-banner{display:flex;align-items:center;gap:8px;flex:none;padding:6px 10px;font-size:12px;
  color:var(--dsw-alias-label-primary,#1f2328);background:var(--dsw-alias-state-warn-tertiary,rgba(210,153,34,.16));
  border-bottom:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22))}
.tpt-banner span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tpt-body{position:relative;flex:1;min-height:0}
.tpt-editor{position:absolute;inset:0;overflow:auto}
.tpt-foot{display:flex;align-items:center;gap:8px;flex:none;height:24px;padding:0 10px;font-size:11px;
  color:var(--dsw-alias-label-tertiary,rgba(127,127,127,.9));
  border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18))}
.tpt-foot .tpt-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;direction:rtl;text-align:left}
.tpt-foot .tpt-spacer{flex:1}
.tpt-overlay{position:absolute;inset:0;display:flex;flex-direction:column;min-height:0;
  background:var(--dsw-alias-bg-base,var(--dsw-alias-bg-layer-1,#fff))}
.tpt-picker{display:flex;flex-direction:column;gap:8px;height:100%;min-height:0;padding:12px}
.tpt-picker-head{display:flex;align-items:baseline;gap:8px;flex:none}
.tpt-picker-head b{font-size:13px;font-weight:600}
.tpt-picker-head em{font-style:normal;font-size:11px;color:var(--dsw-alias-label-tertiary,#888)}
.tpt-search,.tpt-path-input{width:100%;height:28px;padding:0 10px;border-radius:6px;font:inherit;font-size:12px;
  border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));
  background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-primary,inherit);outline:none;flex:none}
.tpt-search:focus,.tpt-path-input:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe)}
.tpt-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:2px;margin:0 -4px;padding:0 4px}
.tpt-item{display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:6px 8px;border:0;border-radius:6px;
  background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;min-width:0;width:100%}
.tpt-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.tpt-item b{font-size:12.5px;font-weight:500;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tpt-item span{font-size:10.5px;color:var(--dsw-alias-label-tertiary,#888);max-width:100%;overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap}
.tpt-hint{padding:10px 2px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary,#888)}
.tpt-error{padding:10px 2px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-error,#d1242f)}
/* ---- Vditor bridge: make the third-party surface inherit the app skin ---- */
.tpt-editor .vditor{height:100%!important;border:0!important;background:transparent!important;
  --panel-background-color:transparent;--panel-shadow:none;--textarea-background-color:transparent;
  --textarea-text-color:var(--dsw-alias-label-primary,#1f2328);
  --border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.22));
  --toolbar-background-color:transparent;--toolbar-icon-color:var(--dsw-alias-label-secondary,#57606a);
  --toolbar-icon-hover-color:var(--dsw-alias-label-primary,#1f2328);
  --heading-border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.22));
  --blockquote-color:var(--dsw-alias-label-secondary,#57606a);
  --ir-heading-color:var(--dsw-alias-label-primary,#1f2328);
  --ir-title-color:var(--dsw-alias-label-tertiary,#8a8f98);
  --ir-bi-color:var(--dsw-alias-brand-primary,#4d6bfe);
  --ir-link-color:var(--dsw-alias-link,#3d5bf0);
  --ir-bracket-color:var(--dsw-alias-label-tertiary,#8a8f98);
  --ir-paren-color:var(--dsw-alias-label-tertiary,#8a8f98);
  --count-background-color:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.tpt-editor .vditor-toolbar,.tpt-editor .vditor-resize,.tpt-editor .vditor-counter,.tpt-editor .vditor-outline{display:none!important}
.tpt-editor .vditor-ir{background:transparent!important}
.tpt-editor .vditor-ir pre.vditor-reset{background:transparent!important;color:inherit;
  padding:20px 22px 160px!important;max-width:900px;margin:0 auto;font-size:15px;line-height:1.78;
  font-family:inherit;caret-color:var(--dsw-alias-brand-primary,#4d6bfe)}
.tpt-editor .vditor-sv{background:transparent!important;color:inherit;padding:16px 18px 160px!important;
  width:100%!important;max-width:none!important;flex:1 1 auto!important;
  font-size:13px;line-height:1.7;font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)}
.tpt-editor .vditor-preview{display:none!important}
.tpt-editor .vditor-reset{color:inherit;font-family:inherit}
.tpt-editor .vditor-reset h1,.tpt-editor .vditor-reset h2,.tpt-editor .vditor-reset h3,
.tpt-editor .vditor-reset h4,.tpt-editor .vditor-reset h5,.tpt-editor .vditor-reset h6{font-family:inherit;font-weight:650}
.tpt-editor .vditor-reset blockquote{border-left:3px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));
  color:var(--dsw-alias-label-secondary,#57606a);padding-left:12px;margin-left:0}
.tpt-editor .vditor-reset code:not(.hljs){background:color-mix(in srgb,var(--dsw-alias-label-primary,#888) 14%,transparent)!important;
  border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary,#888) 10%,transparent);
  border-radius:4px;padding:.12em .35em;font-size:.9em}
.tpt-editor .vditor-reset pre code{background:transparent;padding:0}
.tpt-editor .vditor-ir__marker{color:var(--dsw-alias-label-tertiary,#8a8f98)!important;opacity:0;
  transition:opacity .12s ease}
.tpt-editor .vditor-ir__node:hover>.vditor-ir__marker,
.tpt-editor .vditor-ir__node:focus-within>.vditor-ir__marker,
.tpt-editor .vditor-ir__node--expand>.vditor-ir__marker{opacity:.55}
.tpt-editor .vditor-ir__preview{background:var(--dsw-alias-markdown-code-block,rgba(127,127,127,.14))!important;
  border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));border-radius:8px;padding:10px 12px;
  margin:4px 0 8px}
.tpt-editor .vditor-ir__preview code{padding:0!important;background:transparent!important;font-size:12.5px;line-height:1.6}
.tpt-editor .vditor-copy{top:6px;right:8px;opacity:.55}
.tpt-editor .vditor-copy:hover{opacity:1}
.tpt-editor .vditor-reset img{max-width:100%}
.tpt-editor .vditor-ir table,.tpt-editor .vditor-ir table thead,.tpt-editor .vditor-ir table tbody,
.tpt-editor .vditor-ir table tr,.tpt-editor .vditor-ir table th,.tpt-editor .vditor-ir table td{
  background:transparent!important;color:var(--dsw-alias-label-primary,#1f2328)!important;
  border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.28))!important}
.tpt-editor .vditor-ir table{border-collapse:collapse;min-width:0}
.tpt-editor .vditor-ir th,.tpt-editor .vditor-ir td{padding:6px 10px!important;font-size:13.5px}
.tpt-editor .vditor-ir th{font-weight:600}
`

    /** Install the page stylesheet once (idempotent across HMR reloads). */
    function ensureStyle() {
      if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`) !== null) return
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-live-markdown'
      tag.dataset.pluginCss = STYLE_ID
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    /**
     * Resolve one host route of this plugin under the GUI's own base (honours
     * a reverse-proxy prefix, and the desktop shell's custom origin).
     * @param ctx - client context.
     * @param path - route path without a leading slash, e.g. `md-live/api/read`.
     * @returns an absolute URL string.
     */
    function routeUrl(ctx, path) {
      const service = ctx?.betterSidebar
      if (service !== undefined && typeof service.hostRouteUrl === 'function') {
        try {
          return service.hostRouteUrl(path)
        } catch {
          // fall through to the document base
        }
      }
      return new URL(path.replace(/^\/+/, ''), document.baseURI).href
    }

    /**
     * POST one JSON request to a host endpoint and unwrap its envelope.
     * @param ctx - client context.
     * @param method - `list` | `read` | `write`.
     * @param body - the request payload.
     * @returns the response body.
     */
    async function callApi(ctx, method, body) {
      const response = await fetch(routeUrl(ctx, `md-live/api/${method}`), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new Error(`http-${response.status}`)
      }
      if (!response.ok || payload?.ok === false) throw new Error(payload?.error ?? `http-${response.status}`)
      return payload
    }

    /** Human wording for one wire failure. */
    const FAILURE_TEXT = {
      'bad-cwd': '会话工作目录不可用',
      'bad-path': '路径无效',
      'outside-workspace': '目标不在当前工作区内',
      'unsupported-type': '只支持 Markdown / 文本文件',
      'too-large': '文件超过 8 MB，面板不加载',
      conflict: '文件已在磁盘上被修改',
      'missing-on-disk': '文件已不存在',
      forbidden: '请求被拒绝（来源校验失败）',
      unauthorized: '会话未通过鉴权',
      'body-too-large': '内容过大',
    }

    /** Map a thrown error onto readable copy. */
    function failureText(error) {
      const code = error instanceof Error ? error.message : String(error)
      if (FAILURE_TEXT[code] !== undefined) return FAILURE_TEXT[code]
      if (code.startsWith('http-')) return `请求失败（HTTP ${code.slice(5)}）`
      return code
    }

    /** Count CJK characters and Latin words for the footer. */
    function countStats(text) {
      const cjk = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) ?? []).length
      const latin = (text.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9_'-]+/g) ?? []).length
      return { chars: text.length, words: cjk + latin }
    }

    /** The Vditor global type surface this page touches. */
    let vditorScriptPromise = null

    /**
     * Load the vendored Vditor bundle (script + stylesheet) exactly once.
     * @param cdnBase - URL of the vendored `vditor` root (Vditor appends `/dist/...`).
     * @returns the Vditor constructor.
     */
    function loadVditor(cdnBase) {
      if (window.Vditor !== undefined) {
        if (document.getElementById(LINK_ID) === null) {
          const link = document.createElement('link')
          link.id = LINK_ID
          link.rel = 'stylesheet'
          link.href = `${cdnBase}/dist/index.css`
          document.head.appendChild(link)
        }
        return Promise.resolve(window.Vditor)
      }
      if (vditorScriptPromise !== null) return vditorScriptPromise
      vditorScriptPromise = new Promise((resolve, reject) => {
        if (document.getElementById(LINK_ID) === null) {
          const link = document.createElement('link')
          link.id = LINK_ID
          link.rel = 'stylesheet'
          link.href = `${cdnBase}/dist/index.css`
          document.head.appendChild(link)
        }
        const existing = document.getElementById(SCRIPT_ID)
        const script = existing ?? document.createElement('script')
        const done = () => {
          if (window.Vditor === undefined) {
            reject(new Error('vditor-missing'))
            return
          }
          resolve(window.Vditor)
        }
        script.addEventListener('load', done, { once: true })
        script.addEventListener('error', () => reject(new Error('vditor-load-failed')), { once: true })
        if (existing === null) {
          script.id = SCRIPT_ID
          script.src = `${cdnBase}/dist/index.min.js`
          script.async = true
          document.head.appendChild(script)
        }
      })
      return vditorScriptPromise
    }

    /** Folder glyph used by the file button. */
    function iconFolder(size = 14) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.6 0 1.2.25 1.6.7l1 1.1c.4.45 1 .75 1.6.75h4.6A2.5 2.5 0 0 1 20 10v6.5A2.5 2.5 0 0 1 17.5 19h-12A2.5 2.5 0 0 1 3 16.5z' }),
      )
    }

    /** The tab glyph: a Markdown document with a caret (no letter mark). */
    function iconTab(size = 14) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M6 3.5h7.5L18 8v12.5H6z' }),
        h('path', { d: 'M13.5 3.5V8H18' }),
        h('path', { d: 'M9 12h5M9 15.5h5' }),
      )
    }

    /**
     * Whether the app is currently painted dark (the code theme follows it).
     * @returns true for a dark surface.
     */
    function isDarkSurface() {
      try {
        const raw = getComputedStyle(document.body).backgroundColor || ''
        const match = /rgba?\(([^)]+)\)/.exec(raw)
        if (match === null) return true
        const [r, g, b] = match[1].split(',').map((part) => Number.parseFloat(part))
        if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return true
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 140
      } catch {
        return true
      }
    }


    /** POSIX-ish dirname for both `/` and `\\` separators. */
    function dirnameOf(path) {
      const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
      return cut <= 0 ? path : path.slice(0, cut)
    }

    /**
     * Resolve one image reference against the document's directory.
     * @param dir - the open document's directory.
     * @param src - the raw `src` a Markdown image carried.
     * @returns an absolute path, or '' when the reference is not a local path.
     */
    function resolveLocalImage(dir, src) {
      const trimmed = src.trim()
      if (trimmed === '') return ''
      if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(trimmed)) return ''
      if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return ''
      let clean = trimmed.split('#')[0].split('?')[0]
      try {
        clean = decodeURIComponent(clean)
      } catch {
        // a malformed escape is left as-is; the host fence rejects it anyway
      }
      if (clean === '') return ''
      if (/^[A-Za-z]:[\\/]/.test(clean) || clean.startsWith('/')) return clean
      const parts = dir.replace(/\\/g, '/').split('/')
      for (const segment of clean.replace(/\\/g, '/').split('/')) {
        if (segment === '' || segment === '.') continue
        if (segment === '..') {
          if (parts.length > 1) parts.pop()
          continue
        }
        parts.push(segment)
      }
      return parts.join('/')
    }

    /** Refresh glyph (reload the open document from disk). */
    function iconRefresh(size = 14) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M20 11a8 8 0 1 0-2.3 5.7' }),
        h('path', { d: 'M20 4v7h-7' }),
      )
    }

    /**
     * The page component: picker overlay + Vditor IR surface + save chrome.
     * @param props - the betterSidebar tab component props.
     * @returns the page tree.
     */
    function MarkdownPanel(props) {
      const { ctx, scope, tab } = props
      /** Embedded = the same surface mounted as a file viewer (no picker chrome). */
      const embedded = props.embedded === true
      const sessionId = scope?.sessionId ?? ''
      const cwd = scope?.cwd ?? ''
      const service = ctx?.betterSidebar

      const hostRef = useRef(null)
      const rootRef = useRef(null)
      const vditorRef = useRef(null)
      const docRef = useRef(null)
      const silentRef = useRef(false)
      const saveBusyRef = useRef(false)
      const mountedRef = useRef(true)
      const statsTimer = useRef(0)
      const seedRef = useRef(false)
      const valueRef = useRef('')
      const modeRef = useRef('ir')
      const dirtyRef = useRef(false)

      const [files, setFiles] = useState(null)
      const [listError, setListError] = useState('')
      const [query, setQuery] = useState('')
      const [manual, setManual] = useState('')
      const [picker, setPicker] = useState(embedded !== true)
      const [doc, setDoc] = useState(null)
      const [dirty, setDirty] = useState(false)
      const [saveState, setSaveState] = useState('idle')
      const [notice, setNotice] = useState('')
      const [confirmReload, setConfirmReload] = useState(false)
      const [mode, setMode] = useState(() => {
        try {
          const raw = window.localStorage.getItem(`dsh-live-markdown:${scope?.sessionId ?? ''}`)
          const parsed = raw === null ? null : JSON.parse(raw)
          return parsed?.mode === 'sv' ? 'sv' : 'ir'
        } catch {
          return 'ir'
        }
      })
      const [stats, setStats] = useState({ chars: 0, words: 0 })
      const [ready, setReady] = useState(false)

      const storeKey = `dsh-live-markdown:${sessionId}`

      /** Read this session's remembered page state (last file + mode). */
      const remembered = useCallback(() => {
        try {
          const raw = window.localStorage.getItem(storeKey)
          if (raw === null) return {}
          const parsed = JSON.parse(raw)
          return parsed !== null && typeof parsed === 'object' ? parsed : {}
        } catch {
          return {}
        }
      }, [storeKey])

      /** Persist this session's page state for the next mount/reload. */
      const remember = useCallback(
        (patch) => {
          try {
            window.localStorage.setItem(storeKey, JSON.stringify({ ...remembered(), ...patch }))
          } catch {
            // storage can be full or blocked; the page still works
          }
        },
        [remembered, storeKey],
      )

      /** Refresh the workspace Markdown list. */
      const refreshList = useCallback(async () => {
        setListError('')
        try {
          const res = await callApi(ctx, 'list', { sessionId, cwd })
          if (!mountedRef.current) return
          setFiles(res.files ?? [])
        } catch (error) {
          if (!mountedRef.current) return
          setFiles([])
          setListError(failureText(error))
        }
      }, [ctx, sessionId, cwd])

      /**
       * Point the rendered images at the workspace media route. The `src`
       * attribute is never touched (Lute round-trips it back to Markdown on
       * save); the working URL rides `srcset`, which the browser prefers.
       */
      const decorateImages = useCallback(() => {
        const host = hostRef.current
        const current = docRef.current
        if (host === null || current === null) return
        const dir = dirnameOf(current.path)
        const base = routeUrl(ctx, 'md-live/media')
        for (const img of host.querySelectorAll('.vditor-ir img')) {
          const src = img.getAttribute('src') ?? ''
          const resolved = resolveLocalImage(dir, src)
          if (resolved === '') continue
          const version = current.mtimeMs === undefined ? '' : `&v=${Math.round(current.mtimeMs)}`
          const url = `${base}?sessionId=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(resolved)}${version}`
          if (img.dataset.mdMedia === url) continue
          img.dataset.mdMedia = url
          img.setAttribute('srcset', `${url} 1x`)
          if (img.getAttribute('loading') === null) img.setAttribute('loading', 'lazy')
        }
      }, [ctx, sessionId])

      /** Open one file into the editor. */
      const openFile = useCallback(
        async (target) => {
          if (target === '' || target == null) return
          setNotice('')
          setSaveState('idle')
          try {
            const res = await callApi(ctx, 'read', { sessionId, cwd, path: target })
            if (!mountedRef.current) return
            const next = { path: res.path, name: res.name, mtimeMs: res.mtimeMs, crlf: res.crlf === true, kind: res.kind }
            docRef.current = next
            valueRef.current = res.content ?? ''
            silentRef.current = true
            try {
              vditorRef.current?.setValue(valueRef.current, true)
            } finally {
              silentRef.current = false
            }
            setDoc(next)
            setDirty(false)
            setStats(countStats(res.content ?? ''))
            setPicker(false)
            window.setTimeout(() => {
              if (mountedRef.current) decorateImages()
            }, 30)
            if (!embedded) {
              remember({ path: next.path, mode: modeRef.current })
              try {
                service?.updateTab?.(tab.id, { title: next.name, path: next.path }, sessionId)
              } catch {
                // a retitle is cosmetic; never let it break the open
              }
            }
          } catch (error) {
            if (mountedRef.current) setNotice(failureText(error))
          }
        },
        [ctx, service, sessionId, cwd, tab, decorateImages],
      )


      // Re-decorate after every Vditor re-spin (it replaces blocks wholesale).
      useEffect(() => {
        const host = hostRef.current
        if (host === null) return
        let frame = 0
        const schedule = () => {
          if (frame !== 0) return
          frame = window.requestAnimationFrame(() => {
            frame = 0
            decorateImages()
          })
        }
        const observer = new MutationObserver(schedule)
        observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] })
        schedule()
        return () => {
          observer.disconnect()
          if (frame !== 0) window.cancelAnimationFrame(frame)
        }
      }, [decorateImages, mode, doc === null ? '' : doc.path])

      /**
       * Re-read the open document from disk. Dirty buffers ask first — the
       * banner below carries the confirm, so nothing is lost by accident.
       */
      const reload = useCallback(() => {
        const current = docRef.current
        if (current === null) return
        if (dirtyRef.current) {
          setConfirmReload(true)
          return
        }
        setNotice('')
        openFile(current.path)
      }, [openFile])

      /** Persist the current buffer. */
      const save = useCallback(
        async (force) => {
          const current = docRef.current
          const editor = vditorRef.current
          if (current === null || editor === null || saveBusyRef.current) return
          saveBusyRef.current = true
          setSaveState('saving')
          setNotice('')
          try {
            const content = editor.getValue() ?? valueRef.current
            const res = await callApi(ctx, 'write', {
              sessionId,
              cwd,
              path: current.path,
              content,
              expectedMtimeMs: force === true ? null : current.mtimeMs,
              crlf: current.crlf,
            })
            const next = { ...current, mtimeMs: res.mtimeMs }
            docRef.current = next
            setDoc(next)
            setDirty(false)
            setSaveState('saved')
            window.setTimeout(() => {
              if (mountedRef.current) setSaveState((value) => (value === 'saved' ? 'idle' : value))
            }, 1500)
          } catch (error) {
            const code = error instanceof Error ? error.message : String(error)
            setSaveState(code === 'conflict' || code === 'missing-on-disk' ? 'conflict' : 'error')
            setNotice(failureText(error))
          } finally {
            saveBusyRef.current = false
          }
        },
        [ctx, sessionId, cwd],
      )

      // Styles + Vditor boot. The editor is recreated when the mode changes
      // (this Vditor build exposes no setMode), carrying the buffer over.
      useEffect(() => {
        mountedRef.current = true
        ensureStyle()
        const cdnBase = routeUrl(ctx, 'md-live/vditor').replace(/\/+$/, '')
        let disposed = false
        loadVditor(cdnBase)
          .then((Vditor) => {
            if (disposed || hostRef.current === null) return
            const editor = new Vditor(hostRef.current, {
              mode,
              value: valueRef.current,
              height: '100%',
              width: '100%',
              cdn: cdnBase,
              lang: 'zh_CN',
              icon: 'ant',
              theme: 'classic',
              cache: { enable: false },
              toolbarConfig: { hide: true },
              counter: { enable: false },
              outline: { enable: false },
              resize: { enable: false },
              preview: {
                delay: 120,
                hljs: { style: isDarkSurface() ? 'github-dark' : 'github', lineNumber: false },
                math: { engine: 'KaTeX', inlineDigit: true },
              },
              input: () => {
                if (silentRef.current) return
                setDirty(true)
                window.clearTimeout(statsTimer.current)
                statsTimer.current = window.setTimeout(() => {
                  if (!mountedRef.current) return
                  const next = vditorRef.current?.getValue() ?? ''
                  valueRef.current = next
                  setStats(countStats(next))
                }, 220)
              },
              after: () => {
                if (disposed) return
                setReady(true)
              },
            })
            vditorRef.current = editor
          })
          .catch((error) => {
            if (!disposed && mountedRef.current) setNotice(`编辑器加载失败：${failureText(error)}`)
          })
        return () => {
          disposed = true
          window.clearTimeout(statsTimer.current)
          try {
            vditorRef.current?.destroy?.()
          } catch {
            // a destroyed editor is fine
          }
          vditorRef.current = null
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [mode])

      /** Swap the rendering mode, carrying the current buffer into the new surface. */
      const switchMode = useCallback((next) => {
        if (next === modeRef.current) return
        const editor = vditorRef.current
        if (editor !== null && editor !== undefined) {
          try {
            valueRef.current = editor.getValue()
          } catch {
            // keep the last known buffer
          }
        }
        modeRef.current = next
        remember({ mode: next })
        setReady(false)
        setMode(next)
      }, [])

      useEffect(() => {
        refreshList()
      }, [refreshList])

      // A tab opened with a path seed (from the model, a link, or a chip)
      // lands on that file once the editor can accept it.
      useEffect(() => {
        if (seedRef.current || !ready) return
        const fromTab = typeof tab?.path === 'string' ? tab.path : ''
        const fromStore = embedded ? '' : typeof remembered().path === 'string' ? remembered().path : ''
        const seed = fromTab !== '' ? fromTab : fromStore
        if (seed !== '') {
          seedRef.current = true
          openFile(seed)
        }
      }, [tab?.path, ready, openFile, remembered])

      // Cmd/Ctrl+S saves while the page owns focus.
      useEffect(() => {
        const onKeyDown = (event) => {
          if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return
          const root = rootRef.current
          if (root === null) return
          const active = document.activeElement
          if (active !== null && !root.contains(active)) return
          event.preventDefault()
          save(false)
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => window.removeEventListener('keydown', onKeyDown, true)
      }, [save])

      useEffect(() => {
        mountedRef.current = true
        return () => {
          mountedRef.current = false
        }
      }, [])

      useEffect(() => {
        dirtyRef.current = dirty
      }, [dirty])

      const shown = files ?? []
      const needle = query.trim().toLowerCase()
      const visibleFiles = needle === '' ? shown : shown.filter((file) => file.rel.toLowerCase().includes(needle))
      const statusText = (() => {
        if (saveState === 'saving') return '保存中…'
        if (saveState === 'saved') return '已保存'
        if (saveState === 'error') return '保存失败'
        if (saveState === 'conflict') return '有冲突'
        if (dirty) return '未保存'
        return '已同步'
      })()

      const pickerTree = h(
        'div',
        { className: 'tpt-picker' },
        h(
          'div',
          { className: 'tpt-picker-head' },
          h('b', null, '选择 Markdown 文件'),
          h('em', null, cwd === '' ? '工作区未知' : '当前工作区'),
          h('span', { style: { flex: 1 } }),
          h('button', { className: 'tpt-btn', onClick: refreshList, title: '重新扫描工作区' }, '刷新'),
        ),
        h('input', {
          className: 'tpt-search',
          placeholder: '按路径搜索…',
          value: query,
          spellCheck: false,
          onChange: (event) => setQuery(event.target.value),
        }),
        h('input', {
          className: 'tpt-path-input',
          placeholder: '或输入路径后回车打开（支持相对路径）',
          value: manual,
          spellCheck: false,
          onChange: (event) => setManual(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && manual.trim() !== '') {
              openFile(manual.trim())
              setManual('')
            }
          },
        }),
        h(
          'div',
          { className: 'tpt-list' },
          listError !== ''
            ? h('div', { className: 'tpt-error' }, `读取工作区失败：${listError}`)
            : files === null
              ? h('div', { className: 'tpt-hint' }, '正在扫描工作区…')
              : visibleFiles.length === 0
                ? h('div', { className: 'tpt-hint' }, needle === '' ? '工作区里还没有 Markdown 文件。可以直接在上方输入路径。' : '没有匹配的文件。')
                : visibleFiles.map((file) =>
                    h(
                      'button',
                      { key: file.path, className: 'tpt-item', title: file.path, onClick: () => openFile(file.path) },
                      h('b', null, file.name),
                      h('span', null, file.rel),
                    ),
                  ),
        ),
        h('div', { className: 'tpt-hint', style: { flex: 'none' } }, `${visibleFiles.length} 个文件 · 工作区根目录 ${cwd === '' ? '未知' : cwd}`),
      )

      return h(
        'div',
        { className: 'tpt-root', ref: rootRef },
        h(
          'div',
          { className: 'tpt-bar' },
          embedded
            ? null
            : h(
                'button',
                {
                  className: 'tpt-icon',
                  title: picker ? '收起文件列表' : '选择文件',
                  'data-on': picker ? '1' : '0',
                  onClick: () => setPicker((value) => !value),
                },
                iconFolder(14),
              ),
          h(
            'div',
            { className: 'tpt-title' },
            dirty && doc !== null ? h('i', { className: 'tpt-dot' }) : null,
            embedded ? null : h('span', null, doc === null ? 'Markdown' : doc.name),
          ),
          h(
            'div',
            { className: 'tpt-seg' },
            h('button', { 'data-on': mode === 'ir' ? '1' : '0', title: '即时渲染（Typora 风格）', onClick: () => switchMode('ir') }, '即时'),
            h('button', { 'data-on': mode === 'sv' ? '1' : '0', title: 'Markdown 源码', onClick: () => switchMode('sv') }, '源码'),
          ),
          doc !== null
            ? h(
                'button',
                {
                  className: 'tpt-icon',
                  title: dirty ? '从磁盘刷新（会先确认，未保存修改将丢失）' : '从磁盘刷新',
                  onClick: reload,
                },
                iconRefresh(14),
              )
            : null,
          h(
            'button',
            {
              className: 'tpt-btn',
              'data-primary': dirty ? '1' : '0',
              disabled: doc === null || !dirty || saveState === 'saving',
              title: '保存（Ctrl/⌘ + S）',
              onClick: () => save(false),
            },
            saveState === 'saving' ? '保存中' : '保存',
          ),
        ),
        confirmReload
          ? h(
              'div',
              { className: 'tpt-banner' },
              h('span', null, '有未保存的修改，从磁盘刷新会丢弃它们'),
              h(
                'button',
                {
                  className: 'tpt-btn',
                  onClick: () => {
                    setConfirmReload(false)
                    const current = docRef.current
                    if (current !== null) openFile(current.path)
                  },
                },
                '仍然刷新',
              ),
              h('button', { className: 'tpt-btn', onClick: () => setConfirmReload(false) }, '取消'),
            )
          : null,
        notice !== ''
          ? h(
              'div',
              { className: 'tpt-banner' },
              h('span', null, notice),
              saveState === 'conflict' && doc !== null
                ? h('button', { className: 'tpt-btn', onClick: () => openFile(doc.path) }, '重新加载')
                : null,
              saveState === 'conflict' && doc !== null
                ? h('button', { className: 'tpt-btn', onClick: () => save(true) }, '仍然覆盖')
                : null,
              h('button', { className: 'tpt-btn', onClick: () => setNotice('') }, '关闭'),
            )
          : null,
        h(
          'div',
          { className: 'tpt-body' },
          h('div', { className: 'tpt-editor', ref: hostRef }),
          doc === null || picker
            ? h(
                'div',
                { className: 'tpt-overlay' },
                embedded && doc === null
                  ? h('div', { className: 'tpt-hint', style: { padding: '16px' } }, notice === '' ? '正在打开…' : notice)
                  : pickerTree,
              )
            : null,
        ),
        h(
          'div',
          { className: 'tpt-foot' },
          h('span', { className: 'tpt-path', title: doc?.path ?? '' }, doc === null ? '未打开文件' : doc.path),
          h('span', { className: 'tpt-spacer' }),
          h('span', null, `${stats.words} 字 · ${statusText}`),
        ),
      )
    }

    /**
     * Client plugin body: one tab type in the right Sidebar.
     * @param ctx - the client cordis context.
     */
    function apply(ctx) {
      ctx.effect(
        () =>
          ctx.betterSidebar.registerFileViewer({
            id: 'live-markdown',
            title: 'Markdown',
            icon: (size) => iconTab(size),
            exts: ['md', 'markdown', 'mdown', 'mkd', 'mdx'],
            // Above the built-in preview viewer (0): clicking a Markdown file in
            // the tree lands in the Typora surface instead of the read-only one.
            priority: 20,
            fetchStrategy: 'none',
            component: (viewer) =>
              h(MarkdownPanel, {
                ctx: viewer.ctx,
                store: viewer.store,
                scope: viewer.scope,
                tab: { id: viewer.path, type: 'live-markdown', title: viewer.title, path: viewer.path },
                visible: viewer.visible !== false,
                embedded: true,
              }),
          }),
        'dsh-live-markdown: markdown file viewer',
      )

      ctx.effect(
        () =>
          ctx.betterSidebar.registerTab({
            id: 'live-markdown',
            title: 'Markdown',
            description: 'Typora 风格即时渲染编辑 Markdown（打开工作区文件、⌘S 保存）',
            icon: (size) => iconTab(size),
            order: 55,
            single: true,
            component: MarkdownPanel,
          }),
        'dsh-live-markdown: right-sidebar tab',
      )
    }

    exports.apply = apply
    exports.inject = ['betterSidebar']
    return module.exports
  },
})
