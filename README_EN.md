# dsh-live-markdown

A live (instant-rendering) **Markdown editing page** for the DSH right Sidebar. Click a `.md` file and edit it as rendered content — no more bouncing between source and preview.

The interaction follows Typora's instant-rendering (IR) style, but this is an independent open-source plugin and is **not affiliated with Typora or APPMakes**.

[中文 README](./README.md)

- **Instant rendering (IR)**: headings, bold, lists, quotes, tables and code blocks render in place; syntax markers appear on hover.
- **Source mode**: one click to plain Markdown, and back without losing the buffer.
- **⌘/Ctrl + S save** with an mtime check — if the file changed on disk you get "reload / overwrite anyway" instead of a silent overwrite.
- **Click a file, get the editor**: registers a `.md/.markdown/.mdown/.mkd/.mdx` file viewer (priority 20, above the built-in read-only preview), so the file tree, file search and Markdown links in chat all land in the editor. Turn the `Markdown` viewer off in Side-card settings to fall back.
- **Workspace file list**: the full `+ → Markdown` page scans the session workspace for Markdown/text files with search and a manual path box.
- **Reload from disk**: the refresh button in the header re-reads the open file (image URLs carry a `v=<mtime>` version, so a replaced image updates too); a dirty buffer asks first — "reload anyway" or "cancel".
- **Local images render**: `![](./img/x.png)` and `![](/abs/path.png)` resolve through the `/md-live/media` route against the session workspace (CJK and spaces included); the `src` attribute is left untouched, so saving never rewrites the reference.
- **Offline**: Vditor + Lute + highlight.js + KaTeX are vendored — no CDN requests.
- **Remembers where you were**: per-session last file and mode, restored after a reload.

## Screenshots

![Workspace file list](docs/page.png)
![Editor](docs/doc.png)

## Layout

```
lib/index.js    host half: /md-live/api/{list,read,write} + /md-live/vditor/* assets
lib/client.js   browser half: registers the betterSidebar tab and the md file viewer
assets/vditor/  vendored Vditor runtime
cordis.patch.yml  bundle patch (one loader entry)
```

Every request goes through the same `ctx.connection.requestRejection()` admission fence the rest of the host uses; paths resolve against the session workspace and are re-checked after `realpath`.

## Install

```bash
dsh plugin --profile web add dsh-live-markdown
```

Then refresh the page; **Markdown** appears in the right Sidebar's `+` menu.

<details><summary>Manual install</summary>

```bash
ln -s /path/to/dsh-live-markdown ~/.dsh/profiles/web/node_modules/dsh-live-markdown
# then append to ~/.dsh/profiles/web/cordis.patch.yml:
# - insert:
#     - id: dsh-live-markdown
#       name: 'dsh-live-markdown'
```

</details>

DSH watches that patch file and mounts the plugin live; refresh the page and **Markdown** shows up in the right Sidebar's `+` menu.
Uninstall: drop the entry and restart `dsh web`.

## Usage

- Folder icon: toggle the workspace Markdown list (full page only)
- `即时` / `源码`: switch render mode (buffer preserved)
- `保存` or `⌘S` / `Ctrl+S`: save
- On conflict: `重新加载` / `仍然覆盖`

## License

MIT for this plugin. Third-party notices are in [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) (Vditor MIT, Lute Mulan PSL v2, highlight.js BSD-3, KaTeX MIT, ant icons MIT).

## Disclaimer

Not affiliated with, endorsed by, or sponsored by Typora (APPMakes). "Typora" is mentioned only to describe the editing style; this project contains no Typora code, icons or assets.
