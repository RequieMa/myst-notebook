# TODO

> 当前版本 **v0.2.8**。已完成的历史任务（v0.2.5 的 6 个 UX fix 及其 subagent 编排流程）已从本文件移除，
> 过程记录见 `docs/superpowers/plans/` 与 `CHANGELOG.md`。

## 待设计（暂不实现）

- [ ] **数学记号体验重新设计** — 现状：数学记号有 3 个调用入口（① 左侧 Math Palette 树点击；② `\` 后自动补全；③ `Ctrl+Shift+M` QuickPick）。`Ctrl+Alt+S` 保存的记号现在出现在 ① 和 ③（③ 已修，新增「Saved symbols」区，不再受 top-20 截断）；② 仍只显示 `\` 前缀记号。待重新设计整体体验（例如：统一保存记号的展示、让 ② 也能访问非 `\` 记号等）。本次先不做额外修改。

## 待实现

### 1. 预览中的可折叠内容（`<details>` / `:::{dropdown}` / `:class: dropdown`）

**来源**：日常记笔记时，为了版面简洁会把拓展内容（长证明、推导、附录）折叠起来。
GitHub / Jupyter Book 都支持标准 HTML 写法：

```html
<details>
<summary>▶ Proof</summary>

long proof with **markdown** inside

</details>
```

**调研结论（已证实，可行）：走原生 `<details>`，不需要 JS。**

证据链：

- VS Code notebook markdown 渲染器
  (`extensions/markdown-language-features/notebook/index.ts`) 对每个 cell 用
  `new MarkdownIt({ html: true })` 渲染，然后 `previewNode.innerHTML = ...`。
  工作区可信时**完全不净化**；不可信时走 DOMPurify，其 `allowedHtmlTags` 白名单明确包含
  `details` / `summary`，DOMPurify 默认属性表包含 `open` / `style` / `class`。
  → `<details>` 不会被 VS Code 剥掉（可信/不可信都成立）。
- 每个 cell 渲染进自己的 shadow root，一次渲染一个 cell → **折叠块必须完整落在同一个 cell**，
  跨 cell 的 `<details>` 无解。
- 本仓实测（用真实 `mystRenderer` 插件 + markdown-it 跑）：
  - 单 cell 的 `<details>…</details>` 已经能正常输出，内部空行之后的 markdown / 公式会正常解析；
  - `:::{dropdown}` 当前渲染成静态 admonition，标题显示 `DROPDOWN`（自定义标题被丢弃）；
  - `:class: dropdown` 完全没解析，会作为正文文字显示。
- **唯一阻塞**：`src/core/blockSplitter.ts` 按空行切块，`<details>` 内含空行时被拆成 3 个 cell。

**实现方案**：

- [ ] **A. 原生 HTML**：`blockSplitter` 跟踪 `<details>`…`</details>` 嵌套深度，深度 > 0 时空行不切块；
      先扫全文确认存在 `</details>` 再进入保护（未闭合不吞文档）。round-trip 不变（只改切分）。
- [ ] **B. `:::{dropdown} Title` + `:open:`**：directive 用栈记录类型（替代单一 depth），
      输出 `<details class="myst-dropdown" [open]><summary>Title</summary>…</details>`；
      内容仍由 markdown-it 原生解析（公式/代码/列表照常）。
- [ ] **C. `:class: dropdown`**：解析 admonition 选项行，命中时用 `<details>` 包住原 admonition
      （含图标 + 自定义标题；顺带补上目前被丢弃的 admonition 自定义标题）。
- [ ] 单测：`splitBlocks` 保块（空行 / 嵌套 / 未闭合 / 代码围栏内）、renderer HTML 输出、选项解析；
      冒烟：展开/收起、编辑态往返、折叠块内滚动与复制。
- [ ] 文档 + CHANGELOG；修正 `test-fixtures/smoke-workspace/admonition-test.md` §3
      （它声称 `:class: dropdown` 已支持，属于错误 fixture）。

**已知限制**：

- `<summary>` 内不解析 markdown（CommonMark html_block 规则），dropdown 标题按纯文本处理。
- 折叠状态没有持久化：cell 重新渲染（改文本、虚拟滚动回收）会重置为 `open` 初始状态。
- markdown 单元格里无法执行脚本（innerHTML 不执行 `<script>`，CSP 也拦 inline handler），
  所以「全部展开/收起」这类交互做不了，原生 details 是唯一稳妥路径。

### 2. Graph 可视化

现状已迁至 `graph-visualization-enhancement` 分支（19 commits，v0.3.0 WIP，**尚未合并**；
该分支的 `TODO.md` 有完整的功能状态表与已知问题）。

- [ ] 合并/rebase 后补 v0.3.0 冒烟测试（功能表 14 项已实现，待验证）。
- [ ] Citation ↔ Citation 边：`citationLink` 协议已就绪，缺 bib / Zotero importer（CSL-JSON 无原生 related 字段）。
- [ ] 已知小问题：citation 节点固定尺寸与 note 节点连接度缩放不一致；圆形边界缺「Your notes」标签；
      citation hit area 与 label 的 y-offset 略重叠；4 个测试文件重复 DOM stub（可提到 vitest setupFiles）。
- [ ] **Cross-references 未接入图谱**：section target（`(name)=`）、带编号的公式标签（`$$ … $$ (label)`）
      以及 `{eq}` role 目前只在 renderer 生效，应作为图节点/边呈现（与 citation / wikilink 一致）。

### 3. 公式编号 + Pandoc 兼容

**来源**：竞品 mdmath 的差异化功能。KaTeX 本身支持 `\begin{equation}...\end{equation}` 自动编号（CSS counter），
`markdown-it-texmath` 插件也提供 `$$...$$ (1)` 语法编号。但 KaTeX 不原生支持 `\label`/`\ref` 交叉引用，需要额外后处理。

**待调研**：

- [ ] 当前 myst-notebook 的 markdown-it 管线是否已支持 `\begin{equation}` 编号？
- [ ] 是否需要集成 `markdown-it-texmath` 或自行实现？
- [ ] Pandoc 兼容具体指什么？（`$` 分隔符规则已有，可能是公式编号/标签语法）

### 4. Ctrl+Shift+Enter 全运行

**来源**：竞品 Markdown Preview Enhanced (MPE) 的交互模式。MPE 支持 shift-enter 运行当前代码块、ctrl-shift-enter 运行全部。

**当前状态**：myst-notebook 已有 cell-by-cell 执行（`mystController.ts`），但没有「运行全部」的快捷键/命令。

**待实现**：

- [ ] 注册 `notebook.executeAll` 或自定义 command。
- [ ] 绑定 Ctrl+Shift+Enter 快捷键（when: notebookEditorFocus && notebookType == myst-notebook）。
- [ ] 考虑安全开关（MPE 的 `enableScriptExecution` 默认关闭）。
