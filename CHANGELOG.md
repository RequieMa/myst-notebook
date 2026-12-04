# Changelog

## [0.2.9] - 2026-12-04

### Added
- **Collapsible dropdowns** — `:::{dropdown} Title` now renders as a native `<details>` / `<summary>` block instead of a static admonition. The body keeps full markdown, math, code and nested directives, and the `:open:` option starts a dropdown expanded. No JavaScript and no raw HTML in the source.
- **Dropdown interaction** — single click on a dropdown keeps the cell in preview and toggles the disclosure; double-click enters edit mode; `←` / `→` collapse and expand the selected dropdown. Arrow keys are handled by host-side keybindings that message the renderer, because the preview iframe never receives keyboard focus after a click.
- **Showcase examples** — `myst-showcase.md` now demonstrates a collapsed derivation and an `:open:` dropdown.

### Changed
- **Directive parser tracks a stack** — nested `:::` directives now close with the token that matches their opener (dropdown → `</details>`, admonition → `</div>`), so dropdowns can contain admonitions and vice versa.

## [0.2.8] - 2026-10-26

### Fixed
- **Labeled `$$ … $$ (label)` equations no longer swallow the rest of the document** — MyST/Jupyter Book number an equation by putting the label on the closing fence (`$$ … $$ (eq-1)`), which the renderer and cell splitter did not recognize as a terminator, so every line below the equation was absorbed as math content. The `$$` closer now accepts an optional `(label)`.

### Added
- **Labeled equations expose an anchor** — the `(label)` is emitted as an `id` on the rendered math block, so `[](#label)` and `[text](#label)` links resolve to the equation.
- **Externally-managed Python detection** — read-only base interpreters (uv `~/.local/share/uv/python`, Homebrew, and any PEP 668 `EXTERNALLY-MANAGED` environment) are now detected before the install attempt. Instead of failing through pip → uv, the extension shows a clear message and tells you to select a virtual environment.
- **MyST cross-references** — `(name)=` targets now attach an `id` to the following heading (so `#name` links resolve); labeled `$$ … $$ (label)` equations get sequential `(N)` numbers shown beside the equation; and the `{eq}`label`` role renders as a link to that number. Forward references work, and unknown labels fall back to literal text.
- **Markdown footnotes** — `[^1]` references render as superscripts with their definitions, using notebook-safe markup (VS Code's renderer strips `<section>` and fragment links), and the cell splitter keeps a `[^1]:` definition with the preceding paragraph so the reference resolves.
- **YAML frontmatter metadata card** — a leading `--- … ---` block now renders as a compact document-metadata card (title/subtitle/author/date/kernel) instead of a raw-YAML heading.

## [0.2.7] - 2026-10-09

### Fixed
- **Deleting a cell no longer jumps to the first cell** — `Ctrl+D` is a structural edit that resets VS Code's internal focused-cell pointer to cell 0; the auto-preview handler was re-entering edit mode afterwards and yanking the selection to the first cell. The handler now detects the cell-count decrease and skips the edit re-entry.
- **Saved LaTeX always appears in the math QuickPick** — user-saved snippets (`Ctrl+Alt+S`) were only listed in `Ctrl+Shift+M` when they happened to fall inside the top-20 recency window; they now always appear under a dedicated "Saved symbols" section.
- **`Ctrl+↑/↓` multi-select no longer collapses** — auto-preview (`notebook.quitEditAllCells`) was resetting a growing keyboard multi-select back to a single cell on every keypress; multi-cell selections now skip auto-preview, so the selection extends continuously.

## [0.2.6] - 2026-09-06

### Changed
- **Multi-select now on `Ctrl+↑/↓`** — the keyboard cell multi-select shortcut moved from `Ctrl+Shift+↑/↓` to `Ctrl+↑/↓` (no Shift), which previously scrolled. Holding `Ctrl+↑` or `Ctrl+↓` extends/shrinks the cell selection.

### Fixed
- **Single-click edit crash on VS Code ≥ 1.95** — `NotebookEditorSelectionChangeEvent.selection` was renamed to `selections` (the old field is `undefined` on newer VS Code), so single-click-to-edit threw. Migrated to `selections`; auto-preview was unaffected because it ran before the offending access.
- **"Running..." status only on `▶ Run` clicks** — `Shift+Enter` and the built-in Run button bypassed the wrapped `execute`, so the cell status bar never flipped to `⏳ Running...` on those paths. Execution state now flows through a `MystController.onDidChangeCellExecution` event, so every run path shows the indicator.
- **Pre-existing type errors** — `@types/vscode@^1.85.0` resolves to 1.125.0, which removed `createNotebookCellStatusBarItem` and `NotebookCellStatusBarItem.dispose` and made the private `execute` inaccessible externally. Migrated the status bar to the `registerNotebookCellStatusBarItemProvider` provider API and made `execute` public; `tsc --noEmit` is now clean.

## [0.2.5] - 2026-09-05

### Added
- **Font-size shortcuts + status-bar dropdown** — `Ctrl+Alt+=` / `Ctrl+Alt+-` step the notebook font size (8–32px), persisted to user settings; a status-bar item shows the current size and opens a QuickPick on click.
- **Keyboard cell multi-select** — `Ctrl+Shift+↑/↓` extend/shrink the cell selection with text-editor-style anchor behavior, so multi-selected cells can be copied/pasted natively.
- **HTML comments visible in preview** — markdown `<!-- ... -->` comments now render in gray italic with their markers instead of being hidden.
- **Save selected LaTeX** — `Ctrl+Alt+S` saves the exact cursor-selected LaTeX in the current cell to the math-symbol store; saved snippets appear in the Math Palette, QuickPick, and `\` completion.

### Fixed
- **Auto-preview on focus loss** — moving the selection to another cell now reverts the previously-edited cell to its rendered preview.
- **Completion after `\\`** — typing a LaTeX line break (`\\`) now hides the `\` completion list instead of leaving it open to swallow Tab/Enter.

## [0.2.0] - 2026-08-08

### Added
- **`:::` directive rendering** — MyST colon-fence directives (`:::{note}`, `:::{warning}`, `:::{tip}`, `:::{danger}`, `:::{error}`, `:::{important}`, `:::{hint}`, `:::{attention}`, `:::{caution}`, `:::{seealso}`, `:::{admonition}`) now render inline in the notebook editor with:
  - **Color-coded left borders and backgrounds** — note=purple, warning=amber, danger=red, important=blue, hint=green, etc.
  - **Type-specific icons** — 📝 note, ⚠️ warning, 🚨 danger, 💡 tip/hint, etc.
  - **Full markdown body content** — headings, code fences, tables, math blocks (`$$`), inline formatting (`**bold**`, `*italic*`, `` `code` ``, `[links]()`), and inline math (`$...$`) all render inside admonitions.
- **Fixed `extendMarkdownIt` activation** — changed from the passive `{ extendMarkdownIt }` return pattern (which the parent `vscode.markdown-it-renderer` never called) to the active `ctx.getRenderer('vscode.markdown-it-renderer').then(api => api.extendMarkdownIt(...))` pattern (same as VS Code's built-in markdown-math extension).

### Fixed
- **Code fences inside `:::` blocks no longer split the cell** — `splitBlocks()` now correctly tracks `colonDepth` when encountering backtick fences (` ``` `) inside `:::` directive blocks, preventing `flushProse()`/`flushCode()` from fragmenting the cell.
- **`:::` closers with no preceding blank line are now recognized** — a source normalization pass (`md.parse` monkey-patch) ensures `::: ` always lands on its own line after a paragraph break, preventing markdown-it's paragraph rule from consuming the closer as inline text.

### Changed
- Removed "MyST colon-fence directives are not rendered" from README Limitations section.

## [0.1.5] - 2026-07-30

### Added
- **Project-level symbol persistence** — used math symbols are now saved to `.vscode/myst-symbols.json` with usage counts and timestamps. Data survives VS Code restarts and can be committed to git for team sharing. Legacy `workspaceState` data is auto-migrated on first activation.
- **Snippet cursor placement for brace commands** — selecting `\mathbf{}`, `\frac{}{}`, `\sqrt{}`, and other brace-wrapping commands now places the cursor *inside* the braces using VS Code snippet tab stops (`$1`, `$2`). Press Tab to jump between arguments.
- **Expanded math symbol list** — from 113 to **481** KaTeX-supported commands across 23 categories, including font commands (`\mathbf`, `\mathbb`, `\mathcal`, `\mathfrak`), trig/hyperbolic functions (`\sin`, `\cos`, `\arctan`), extended arrows (`\rightarrow`, `\longrightarrow`, `\mapsto`), delimiters (`\langle`, `\lceil`, `\lfloor`), decorations (`\widehat`, `\widetilde`, `\overline`), and many more.
- **Usage-based completion sorting** — frequently-used symbols rise to the top of the completion list, ordered by usage count then recency.

### Changed
- `MathSymbolStore` now reads/writes `.vscode/myst-symbols.json` instead of VS Code's `workspaceState`. A `FileSystemWatcher` reloads the config when edited externally (e.g., `git pull`).
- `Ctrl+Shift+M` QuickPick now uses O(1) `MATH_SYMBOLS_BY_LATEX` lookup for snippet-aware insertion.

### Fixed
- **Usage count inflation** — cell-exit scanning (linter) was calling `store.add()` on every math symbol in the document, inflating usage counts on every cursor move and VS Code restart. Now uses `markSeen()` — counts only increment on explicit user insertions (completion accept, QuickPick, palette click).
- **`\` completion inside multi-line display math** — `isInsideMathContext` was line-based and couldn't see `$$` delimiters on other lines, so `\` completions silently failed in `$$...$$` blocks that spanned multiple lines. Now scans full document text up to the cursor.

## [0.1.4] - 2026-07-21

### Added
- **▶ Run button on code cells** — every code cell now shows a `▶ Run` button in the cell toolbar. Click to execute that cell; the button shows `⏳ Running...` while the cell is in flight and disables itself to prevent duplicate runs.
- **Single-click cell edit** — switching to a different markup cell auto-enters edit mode (no double-click needed). For re-clicking the same cell, use the built-in cell toolbar's Edit action.

### Known limitations
- **Clicking an already-selected markup cell** does not enter edit mode. VS Code's `onDidChangeNotebookEditorSelection` event only fires on selection CHANGE, and VS Code has no public API to detect clicks on rendered markup webview content (microsoft/vscode-discussions#1839). Use the cell toolbar Edit button or press Enter.

### Fixed
- **LaTeX backslash duplication in math autocomplete** — typing `\` inside `$...$` and selecting a symbol (e.g. `\alpha`) from the completion list no longer produces `\\alpha`. The completion provider now sets an explicit replace-range that includes the trigger backslash.

## [0.1.3] - 2026-07-15

### Fixed
- **Empty file opens with zero cells** — brand-new `.md` files now auto-inject a starter markup cell so the user has somewhere to type. Previously `textToCells('')` returned an empty array, producing a notebook with no editable surface.
- **Overly aggressive `uv` heuristic removed** — `~/.local/bin/` and `.venv/bin/` Pythons were falsely assumed to be uv-managed, causing `uv pip install` to fail for pyenv, standard-library venv, and other non-uv environments. These now default to the correct `<interpreter> -m pip install`.
- **Math picker stores linted symbols**: `\mathbf R` is now corrected to `\mathbf{R}` before storage via a dedicated `collectMathPaletteItems` pipeline (extract → lint → tokenize).

### Changed
- **Kernel install fallback chain: conda → pip → uv**. The extension now tries each approach in order — conda first (for conda env paths), then `<interpreter> -m pip install`, then `uv pip install` as last resort. Each step falls through to the next on failure.
- **Cross-platform conda env detection** — Windows conda paths (`\envs\<name>\`) are now recognized alongside Unix paths (`/envs/<name>/`).
- **uv auto-bootstrapped** — when pip fails and `uv` is not on PATH, the extension silently installs uv via the official install script and retries with it.
- **Removed `--break-system-packages` special case** — Homebrew Python now follows the standard chain (pip → uv fallback) instead of a hardcoded flag.
- **Ctrl+Shift+E** now toggles the current cell to a Code cell (instead of inserting a new cell). Consistent with **Ctrl+Shift+R** which toggles to Markdown.
- **Math Palette** panel is now always visible (removed the overly strict `when: "notebookType"` clause).

### Added
- **MyST: Reinstall Runtime** command — clears the saved default kernel so the Python environment picker re-appears on next code execution.
- **MyST: Convert Cell to Markdown** (`Ctrl+Shift+R`) — toggle a code cell back to Markdown.
- **MyST: Convert Cell to Code** (`Ctrl+Shift+E`) — toggle a Markdown cell to an executable Code cell.
- **Progress notification** during `ipykernel`/`jupyter-server` install — a VS Code progress bar now shows while packages are downloading.

### Known limitations (documented, not fixed)
- **MyST colon-fence directives** (`:::{note}`, `:::{warning}`, etc.) are NOT rendered inline. VS Code's notebook renderer uses `md.renderInline()` which fundamentally cannot process block-level or core-level markdown-it rules. The directives remain as plain source text — `jupyter-book build` handles final rendering. Documented in README § Limitations.

## [0.1.2] - 2026-07-15

### Fixed
- **Marketplace README links**: all relative paths (images, cross-references, language switcher) changed to absolute GitHub URLs so they resolve on the VS Code Marketplace.
- **Absolute URLs use correct branch name** — changed `main` → `Master` in all `github.com` and `raw.githubusercontent.com` URLs to match the repo's actual default branch.
- **Demo GIFs committed to repo** — `demo.gif`, `demo-run.gif`, `demo-graph.gif`, `demo-render.gif`, `demo-math.gif` are now tracked so Marketplace can display them.

## [0.1.1] - 2026-07-12

### Changed
- **Notebook priority changed from `option` to `default`** — `.md` files now automatically open as MyST Notebook without needing "Reopen With" each time.
- **Publisher ID** updated to match Marketplace publisher.
- **Icon** updated to RequieMa logomark (dark).

## [0.1.0] - 2026-07-06

### Added

- Code cell execution against a self-owned Jupyter server (no Jupyter extension required). MyST discovers Python environments via the Python extension, launches a `jupyter-server` in the chosen environment, and communicates over the Jupyter protocol via `@jupyterlab/services`.
- Kernel lifecycle commands: **MyST: Restart Kernel** and **MyST: Interrupt Kernel** (Command Palette + toolbar stop button).
- Automatic recovery when a kernel dies — next cell run starts a fresh kernel without a window reload.
- Incremental (streaming) cell output — output lines appear as they are produced, not all at once on completion.
- Vendored KaTeX CSS with fonts inlined as data URIs — math renders correctly with no network connection.
- `figure` and `image` directive rendering — `:::{figure}` and `:::{image}` blocks render as `<figure>/<img>` with caption support.
- Deterministic cursor landing at offset 0 after the common single-paragraph auto-split.
- **Alt+Enter** — insert a literal newline inside a markup cell without splitting it.
- **Ctrl+D** — delete the selected cell when not in edit mode.
- Shorthand fences: type ` ```run ` or ` ```show ` in a prose cell and press Enter to auto-expand into an executable or display-only code cell.
- Auto-install of `ipykernel` and `jupyter-server` into the chosen environment when they are missing.
- Getting-started walkthrough shown on install.
- One-click **Open as MyST Notebook** editor toolbar button and command.
- One-time first-open prompt offering to open a `.md` in a MyST workspace as a MyST Notebook (dismissible with "Don't ask again").
- Continuous integration: typecheck, unit tests, headless integration smoke test, and `.vsix` packaging run on every push/PR; tagged `v*` releases publish to the Marketplace automatically.

### Changed

- Removed `ms-toolsai.jupyter` extension dependency — MyST manages its own kernel and no longer uses the Jupyter extension API.
