<sub>🌐 <b>English</b> · <a href="https://github.com/RequieMa/myst-notebook/blob/Master/README-cn.md">中文</a></sub>

# MyST Notebook

> *"Writing in VS Code was painful. Why cannot we only focus on typing? Here I am"*

<!-- Support badges — always at the top, next to the value prop -->
[![Ko-fi](https://img.shields.io/badge/Support-ko--fi-FF5E5B?style=flat&logo=ko-fi&logoColor=white)](https://ko-fi.com/requiema)
[![Afdian](https://img.shields.io/badge/Support-爱发电-946CE6?style=flat)](https://afdian.com/a/requiema)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](https://github.com/RequieMa/myst-notebook/blob/Master/LICENSE)
[![VS Code](https://img.shields.io/badge/VS_Code-1.85+-blue.svg)](https://code.visualstudio.com/)
[![Marketplace](https://img.shields.io/visual-studio-marketplace/v/RequieMa.myst-notebook?style=flat&label=Marketplace&color=blue)](https://marketplace.visualstudio.com/items?itemName=RequieMa.myst-notebook)

<br>

**Edit MyST Markdown (`.md`) in VS Code's notebook editor.** Prose renders in place as you type, math renders inline with KaTeX, and `{code-cell}` blocks run through Jupyter — all in one pane, no separate preview, no build step.

[Install](#quick-start) · [Features](#whats-here) · [Zotero](#zotero-citations) · [Shortcuts](#keyboard-shortcuts) · [Structure](#repository-structure)

---

<!--
  Hero GIF: show opening a .md as MyST Notebook → typing prose → rendering → running a code cell.
  Record 20–30 seconds of the Extension Development Host.
-->
<p align="center">
  <img src="https://raw.githubusercontent.com/RequieMa/myst-notebook/Master/demo.gif" alt="MyST Notebook · prose rendering, math, and code execution inline in VS Code" width="100%">
</p>

---

## Quick Start

Install from the VS Code Marketplace, open a MyST `.md`, and start writing.

1. Install **MyST Notebook** from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=RequieMa.myst-notebook)
2. Open a `.md` file in a MyST / Jupyter Book project (one with a `myst.yml`)
3. Click **Open as MyST Notebook** in the editor toolbar, or right-click the tab → **Reopen Editor With… → MyST Notebook**

To make MyST Notebook the default for `.md` files: **Command Palette → Configure default editor for '.md' → MyST Notebook**.

**Requirements:** VS Code 1.85+ · [Python extension](https://marketplace.visualstudio.com/items?itemName=ms-python.python) (for code execution) · A Python environment (optional — editing and rendering work without one)

---

## What's Here

| Capability | What it does | How to use |
|------------|-------------|------------|
| **Inline rendering** | Prose and math (`$…$`, `$$…$$`) render in place when you move focus | Just type, then move to another cell |
| **`:::` directive rendering** | Admonitions (`:::{note}`, `:::{warning}`, `:::{tip}`, `:::{danger}`, etc.) render inline with colored borders, icons, and full markdown body content | Type `:::{note}` then your content, close with `:::` |
| **Collapsible dropdowns** | `:::{dropdown} Title` renders as a native collapsible block (no JavaScript); the body supports markdown, math, code and nested directives | Click the summary to toggle, double-click to edit, `←` / `→` to collapse/expand; add `:open:` to start expanded |
| **Cross-references** | Section targets `(name)=`, numbered equations `$$…$$ (label)`, and the `{eq}` role resolve as anchors/links within a cell | Put `(name)=` above a heading, label equations with `$$…$$ (label)`, reference them with the `{eq}` role |
| **Footnotes** | `[^1]` references render as superscripts with their definitions at the bottom of the cell | Write `text[^1]` and a `[^1]: note` definition in the same block |
| **Frontmatter card** | A leading YAML block renders as a compact metadata card instead of raw YAML | Open the file with `---`, then `title:` / `author:` / `date:` … then `---` |
| **Executable code cells** | `{code-cell}` blocks run through Jupyter, output streams live | `Ctrl+Shift+E` to insert, `Shift+Enter` to run, or click `▶ Run` on the cell |
| **▶ Run button** | Every code cell has a `▶ Run` button at its bottom-right corner that shows `⏳ Running...` while the cell executes | Click `▶ Run` to execute that cell |
| **Quick-edit** | Switching to a markup cell auto-enters edit mode (dropdown cells stay in preview — double-click them to edit) | Click a different cell, or press Enter on the current one |
| **Knowledge graph** | `[[wikilinks]]`, backlinks, and a D3 force graph — MyST-aware, including `{cite}` roles as nodes | `Ctrl+Shift+G` to open the graph |
| **Zotero citations** | Insert `{cite}` references from your Zotero library, one command to configure | Run **MyST: Configure Zotero Citations**, then `Alt+Shift+Z` |
| **Math palette** | Collect frequently-used LaTeX symbols (persisted to `.vscode/myst-symbols.json`), insert with hotkeys | Type `\` inside `$…$` or `$$…$$` for autocomplete, or `Ctrl+Shift+M` for the picker |
| **Auto-split** | Press Enter at end of a paragraph → new cell below, cursor ready | Just press Enter after finishing a paragraph |

---

## Demo Gallery

<!-- One entry per key feature. Record GIFs from the Extension Development Host (F5). -->

### Inline rendering + auto-split

<p align="center"><img src="https://raw.githubusercontent.com/RequieMa/myst-notebook/Master/demo-render.gif" width="100%"></p>

Prose and math render when you leave a cell. Auto-split creates new cells as you write — no mouse, no toolbar, no modal dialogs.

### Code execution

<p align="center"><img src="https://raw.githubusercontent.com/RequieMa/myst-notebook/Master/demo-run.gif" width="100%"></p>

`{code-cell}` blocks discover your Python environment and stream output live. No Jupyter extension required.

### Knowledge graph

<p align="center"><img src="https://raw.githubusercontent.com/RequieMa/myst-notebook/Master/demo-graph.gif" width="100%"></p>

`[[wikilinks]]` and `{cite}` references become graph edges. Navigate your book by structure, not by file tree.

---

## Zotero Citations

MyST Notebook works with your Zotero library to insert `` {cite}`key` `` references as you write — one command to configure, then pick and cite without leaving the keyboard.

### Prerequisites

1. **Zotero desktop** — installed and running (the picker talks to `127.0.0.1:23119`, a local server that only exists while Zotero is open)
2. **Better BibTeX** — Zotero plugin (Tools → Plugins, search "Better BibTeX for Zotero")
3. **Citation Picker for Zotero** (`mblode.zotero`) — recommended alongside MyST Notebook; VS Code will suggest installing both together

### Automated Setup

Run **MyST: Configure Zotero Citations** from the Command Palette in a MyST workspace. The command:

- Detects whether `mblode.zotero` is installed (offers to install if absent)
- Writes the correct `` `{cite}` `` CAYW URL to `.vscode/settings.json`
- Lets you switch between `{cite}` / `{cite:p}` / `{cite:t}` roles

Insert citations with **Alt+Shift+Z** — the Zotero picker pops up, select a reference, press Enter.

> **WSL2 / Windows 10 users:** the automated setup will NOT work out of the box — WSL2's NAT prevents reaching Zotero's `127.0.0.1:23119`. Follow the [WSL2 setup guide](https://github.com/RequieMa/myst-notebook/blob/Master/docs/citation-setup.md#wsl2--windows-10--required-setup) before anything else. **Windows 11 users** can try [mirrored networking](https://github.com/RequieMa/myst-notebook/blob/Master/docs/citation-setup.md#wsl2--windows-10--required-setup) instead (simpler, not yet verified).

### Verify It Works

With Zotero running, test the endpoint:

```bash
curl -s "http://127.0.0.1:23119/better-bibtex/cayw?format=json"
```

Pick a reference in the Zotero popup → JSON describing your selection is returned. Then test the MyST template — run **Alt+Shift+Z** in a `.md` file → a `` {cite}`key` `` lands at your cursor.

### Make Citations Resolve (Reference List)

`` {cite}`key` `` is only half the job — the key must resolve against a `.bib` file for a reference list to appear at build time.

1. **Auto-export a `.bib`** from Zotero: right-click your collection → Export → **Better BibTeX** → check **"Keep updated"** → save as e.g. `references.bib`
2. **Register it** in `myst.yml`:
   ```yaml
   project:
     bibliography:
       - references.bib
   ```
3. **Build** with `jupyter book build --html` — the reference list appears per-page, only for works actually cited.

> ⚠️ **Troubleshooting:** if the picker says "could not connect to Zotero" but Zotero is running, check that `zotero-citation-picker.port` was saved correctly. Don't press Escape in the picker — it produces the same error message as a dead server. Always press **Enter** on a selection.

---

## Keyboard Shortcuts

### Writing & cells

| Key | Action |
|-----|--------|
| **Enter** | Split cell at cursor (or newline inside a fence / empty cell) |
| **Alt+Enter** | Insert a literal newline without splitting |
| **Shift+Enter** | Run cell and advance |
| **Ctrl+Shift+E** | Convert current cell to Code |
| **Ctrl+Shift+R** | Convert current cell to Markdown |
| **Ctrl+Shift+D** | Insert display-only code block below |
| **Ctrl+D** | Delete selected cell (when not in edit mode) |
| **Ctrl+↑ / Ctrl+↓** | Extend / shrink cell selection (multi-select) |

### Math & citations

| Key | Action |
|-----|--------|
| **`\`** inside `$…$` or `$$…$$` | Autocomplete LaTeX symbols (snippets for brace commands) |
| **Ctrl+Alt+S** | Save the selected LaTeX to the math symbol store |
| **Ctrl+Shift+M** | Open math symbol picker (recently used + saved symbols) |
| **Alt+Shift+Z** | Open Zotero citation picker |

### Kernel management (Command Palette)

| Command | Action |
|---------|--------|
| **MyST: Restart Kernel** | Restart kernel, clear all state |
| **MyST: Interrupt Kernel** | Send SIGINT to interrupt a running cell |

---

## Repository Structure

```
myst-notebook/
├── src/
│   ├── extension.ts          # activation entry point
│   ├── mystSerializer.ts     # lossless .md ↔ notebook round-trip
│   ├── mystController.ts     # cell execution orchestration
│   ├── kernelSession.ts      # Jupyter kernel lifecycle
│   ├── cellStatusBar.ts      # ▶ Run button on code cells
│   ├── cellFocus.ts          # single-click cell edit
│   ├── dropdownFocus.ts      # ←/→ toggle dropdowns (renderer messaging)
│   ├── enterSplit.ts         # Enter-key cell splitting
│   ├── mathCompletion.ts     # LaTeX autocomplete
│   ├── core/                 # pure functions: split, serialize, tags, templates
│   └── graph/                # knowledge graph (foam core + webview + VS Code features)
├── renderer/                 # notebook renderer (markdown-it + KaTeX)
├── media/                    # walkthrough images
├── test-fixtures/            # sample MyST workspace for smoke tests
├── .github/workflows/        # CI (build + test) and release (vsce publish)
├── esbuild.js                # bundle script
├── package.json              # extension manifest
└── README.md
```

---

## Limitations

- **Clicking an already-selected markup cell** does not auto-enter edit mode (VS Code API limitation — no public method to detect clicks on rendered webview content). Switch to a different cell, press Enter, or use the cell toolbar Edit button.
- **Relative local image paths** in `figure`/`image` directives may not resolve in the renderer sandbox. Use absolute `https://` URLs or data URIs.
- **Cross-cell links and anchors don't navigate in the editor** — VS Code's notebook renderer renders each cell independently and does not resolve `#fragment` links (`[](#label)`, `{eq}`…`` links, heading anchors) across cells or scroll to them. They resolve correctly in the built output (`jupyter-book build` / MyST build), but inside the notebook editor a reference must be in the **same cell** as its target to show as a resolved link.
- **Footnotes must be in the same cell as their references** — the cell splitter keeps a `[^label]:` definition attached to the immediately preceding paragraph, but a definition placed further away (a different blank-line-separated block) renders in its own cell and its references won't find it.
- **Dropdown summaries are plain text** — inline markdown in the `<summary>` line (e.g. `:::{dropdown} **Bold**`) is not parsed; use plain text or unicode symbols such as `▶`.
- **CRLF line endings** are out of scope for v1 (LF assumed).
- **Blank-line normalization** between blocks is canonicalized to one blank line on first save. Already-canonical files round-trip byte-for-byte.

---

## Acknowledgments

- **[`myst-showcase.md`](./myst-showcase.md)** — the example document used to exercise MyST Notebook's rendering (frontmatter, admonitions, numbered equations, cross-references, footnotes) is contributed by [@calebx89](https://github.com/calebx89) via [this Gist](https://gist.github.com/calebx89/7dab080116f5093b2d60377bed339c94). Thanks for the thorough MyST showcase!

---

## Why I Built This

I write technical documents in MyST, and every existing workflow forced the same compromise: write blind in a plain editor, then run a build to see if it looked right. Preview panes split my attention; Jupyter pulled me into a browser; Quarto and JupyterBook made me stop and compile. None of them let me *write* the way the document actually reads.

So I built the tool I wanted — the source file **is** the notebook, rendered in place, no build step, no second window. If you've felt the same friction, this is for you.

---

## Connect

<div align="center">

| | | |
|---|---|---|
| 📧 | Email | [mazengou@gmail.com](mailto:mazengou@gmail.com) |
| 🌐 | Personal Site | [requiema.github.io](https://requiema.github.io) |
| 📝 | dev.to | [dev.to/requiema](https://dev.to/requiema) |
| 𝕏 | X | [x.com/mazengou](https://x.com/mazengou) |
| 👾 | Reddit | [u/Leather_Rip7919](https://www.reddit.com/user/Leather_Rip7919/) |
| 🔖 | 掘金 | [juejin.cn/user/76300220645242](https://juejin.cn/user/76300220645242) |
| 📦 | Gitee | [gitee.com/requiema](https://gitee.com/requiema) |
| 📖 | 知乎 | [zhihu.com/people/consilivm](https://www.zhihu.com/people/consilivm) |
| 🎬 | Bilibili | 镇魂曲麦 |
| 📱 | 公众号 | 镇魂曲麦 |

</div>
