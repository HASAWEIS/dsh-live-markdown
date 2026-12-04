# dsh-live-markdown

给 DSH 右侧栏用的**实时渲染 Markdown 编辑页**：点开 `.md` 就是「所见即所得」，不用再在源码和预览之间来回切。

体验接近 Typora 的即时渲染（IR）模式，但这是一个独立的开源插件，与 Typora / APPMakes 无任何关联。

[English README](./README_EN.md) · [![CI](https://github.com/HASAWEIS/dsh-live-markdown/actions/workflows/ci.yml/badge.svg)](https://github.com/HASAWEIS/dsh-live-markdown/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/dsh-live-markdown.svg)](https://www.npmjs.com/package/dsh-live-markdown) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

- **即时渲染（IR）**：标题 / 加粗 / 列表 / 引用 / 表格 / 代码块按渲染态呈现，语法标记悬停才显示。
- **源码模式**：一个按钮切到纯 Markdown 源码，切回来内容不丢。
- **⌘/Ctrl + S 保存**：写入前做 mtime 校验，磁盘被别人改过会提示「重新加载 / 仍然覆盖」，不会静默覆盖。
- **点文件即进编辑器**：注册了 `.md/.markdown/.mdown/.mkd/.mdx` 的文件预览器（priority 20，压过内置只读预览），文件树、文件搜索、对话里的 md 链接点开就是这个编辑面。不想要时在「侧栏设置」里把 `Markdown` 这个 viewer 关掉即可回退。
- **工作区文件列表**：`+ → Markdown` 整页会扫描当前会话工作区的 Markdown / 文本文件，支持搜索与手输路径。
- **从磁盘刷新**：标题栏的刷新按钮重读当前文件（图片 URL 带 `v=<mtime>` 版本号，磁盘上换图也会跟着更新）；缓冲区有未保存修改时先弹确认，可选「仍然刷新」或「取消」。
- **图片直接显示**：文中 `![](./img/x.png)`、`![](/abs/path.png)` 这类本地引用经 `/md-live/media` 通道按会话工作区解析后渲染（中文/空格路径也认）；`src` 原样保留，保存不会把引用改写成路由地址。
- **离线**：Vditor + Lute + highlight.js + KaTeX 全部随包内置，不访问任何 CDN。
- **会记住现场**：每个会话记住最后打开的文件和模式，刷新后自动回到原文件。

## 截图

![工作区文件列表](docs/page.png)
![编辑面](docs/doc.png)

## 结构

```
lib/index.js     host 半边：/md-live/api/{list,read,write} + /md-live/vditor/* 静态资源
lib/client.js    浏览器半边：注册 betterSidebar Tab 与 md 文件预览器
assets/vditor/   内置的 Vditor 运行时
cordis.patch.yml bundle 补丁（插入一行 loader entry）
```

所有请求都走 `ctx.connection.requestRejection()` 同一道准入栅栏；路径按会话工作目录解析后 `realpath` 复核，越界即拒。

## 安装

```bash
dsh plugin --profile web add dsh-live-markdown
```

然后刷新页面，右侧栏 `+` 菜单里会多出 **Markdown**。

<details>
<summary>手动安装（不走 npm）</summary>

```bash
ln -s /path/to/dsh-live-markdown ~/.dsh/profiles/web/node_modules/dsh-live-markdown
# 然后在 ~/.dsh/profiles/web/cordis.patch.yml 末尾追加：
# - insert:
#     - id: dsh-live-markdown
#       name: 'dsh-live-markdown'
```

</details>

DSH 会 watch 这个 patch 文件并热挂载；浏览器刷新页面后，右侧栏 `+` 菜单里出现 **Markdown**。
卸载：删掉 patch 里那一行，重启 `dsh web`。

## 交互

- 右上角文件图标：展开 / 收起工作区 Markdown 列表（整页 Tab 才有；单文件标签页里直接进编辑器）
- `即时` / `源码`：切换渲染模式（缓冲区内容保留）
- `保存` 或 `⌘S` / `Ctrl+S`：保存
- 冲突时：`重新加载` / `仍然覆盖`

## 许可

本插件 MIT。内置的第三方组件许可见 [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md)（Vditor MIT、Lute Mulan PSL v2、highlight.js BSD-3、KaTeX MIT、ant icons MIT）。

## 免责声明

本项目与 Typora（APPMakes）没有任何关联，也未获得其背书。"Typora" 仅作为描述交互风格的参照被提及；本项目不包含 Typora 的任何代码、图标或资源。
