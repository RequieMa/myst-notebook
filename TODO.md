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
- **唯一阻塞**（仅针对手写 HTML）：`src/core/blockSplitter.ts` 按空行切块，
  `<details>` 内含空行时被拆成 3 个 cell；`:::{dropdown}` 的 directive 体本来就受 `:::` 深度保护，
  不受影响。

**实现方案（已定）**：

- ~~A. 原生 HTML~~ **不做**：不在 markdown 里手写 HTML。
- [x] **B. `:::{dropdown} Title` + `:open:`** — 已实现（`renderer/mystRenderer.ts`）：
      directive 栈记录类型，dropdown 输出 `<details class="myst-dropdown"><summary>…</summary>…</details>`；
      `:open:` → 原生 `open` 属性；内容仍由 markdown-it 原生解析（公式/代码/列表照常）。
      测试：3 个 renderer 集成测试 + 1 个 splitter 保块测试。
- [x] **交互（单击/双击/键盘）** — 已实现，详见下方「交互模型」。
- [ ] **C. `:class: dropdown`** — 未做；`admonition-test.md` 已改用 `:::{dropdown}`，
      若后续要兼容 sphinx-design 写法再补（顺带补上目前被丢弃的 admonition 自定义标题）。

**交互模型（已实现）**：

- **单击** dropdown → 选中该 cell，只切换展开/收起，**不进入编辑**。
  实现：点击走 VS Code 正常的 `clickMarkupCell`（不拦截），`cellFocus.ts` 检测到该 cell
  含 `:::{dropdown}` 时跳过 `notebook.cell.edit`，同时把 context key
  `mystNotebookDropdownCellFocused` 置为 true。
- **双击** dropdown → 进入编辑。VS Code 原生在 markdown 预览上挂了
  `dblclick → toggleMarkupPreview → setMarkupCellEditState(Editing)`。
- **键盘**：`←` 收起 / `→` 展开。**不在 renderer 里处理**：点击后键盘焦点在 notebook 的
  cell container（不在预览 iframe），renderer 根本收不到 keydown。
  改为 host 侧 keybinding（`cellFocus` 维护 context key，`dropdownFocus.ts` 注册命令），
  通过 renderer messaging（`requiresMessaging: "optional"`）发
  `{ type: 'myst-dropdown-set-open', cellHash, open }` 给 renderer，renderer 按
  `data-myst-cell` 哈希找到对应 `<details>` 并设置 `open`。
  > 公开 API 不暴露 cell id，所以用 cell 源码的 FNV-1a 哈希（`src/core/cellHash.ts`）
  > 在 host 与 renderer 之间对齐 cell。
- **fallback**：若焦点确实落在预览 iframe 内（例如 Tab 到 dropdown 里的链接），
  renderer 里仍保留一份 `keydown` 处理（`←`/`→`/`Enter`/`Space`）。

**交互取舍**：

- 单击 dropdown 会像普通 markdown cell 一样选中它（不再破坏 selection）。
- dropdown 内的链接/表单控件保持 VS Code 原生行为。
- 选中 dropdown cell 时，`←`/`→` 被该 cell 独占（用于折叠），`↑`/`↓` 仍可离开该 cell。

**已知限制**：

- `<summary>` 内不解析 markdown（CommonMark html_block 规则），dropdown 标题按纯文本处理。
- 折叠状态没有持久化：cell 重新渲染（改文本、虚拟滚动回收）会重置为 `open` 初始状态。
- cell 源码里写 `<script>` 不会执行（innerHTML 语义 + CSP）；但 renderer 模块本身运行在
  webview 里，可以挂事件监听——上面的单击/双击/键盘交互就是这么做出来的。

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
