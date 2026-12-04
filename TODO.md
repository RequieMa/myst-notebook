# TODO

> 当前版本 **v0.2.8**。已完成的历史任务（v0.2.5 的 6 个 UX fix 及其 subagent 编排流程）已从本文件移除，
> 过程记录见 `docs/superpowers/plans/` 与 `CHANGELOG.md`。

## 待设计（暂不实现）

- [ ] **数学记号体验重新设计** — 现状：数学记号有 3 个调用入口（① 左侧 Math Palette 树点击；② `\` 后自动补全；③ `Ctrl+Shift+M` QuickPick）。`Ctrl+Alt+S` 保存的记号现在出现在 ① 和 ③（③ 已修，新增「Saved symbols」区，不再受 top-20 截断）；② 仍只显示 `\` 前缀记号。待重新设计整体体验（例如：统一保存记号的展示、让 ② 也能访问非 `\` 记号等）。本次先不做额外修改。

## 待实现

### 1. 预览中的可折叠内容（`<details>` / `:::{dropdown}`）

**来源**：日常记笔记时，为了版面简洁会把拓展内容（长证明、推导、附录）折叠起来。
GitHub / Jupyter Book 都支持标准 HTML 写法：

```html
<details>
<summary>▶ Proof</summary>

long proof with **markdown** inside

</details>
```

**现状（已核查代码）**：

- `renderer/mystRenderer.ts` 的 `html_block` / `html_inline` 除 HTML 注释外原样透传，
  所以「不跨 cell」的 `<details>` 理论上有机会渲染出来。
- **真正的阻塞在切分**：`src/core/blockSplitter.ts` 在空行处 flush prose。
  `<details>` 内部只要有空行（长证明几乎必然有），开标签、正文、闭标签就会被拆进
  不同的 cell；每个 cell 独立渲染，浏览器会把未闭合标签自动补全 → 折叠块失效或内容错位。
- `:::{dropdown} Title` 目前命中 admonition 规则，渲染成**静态**方框，不可折叠。
- 待实测：VS Code notebook 输出对 `<details>` / `<summary>` 的净化白名单。
  若标签被剥离，则需退化为 renderer 输出受控结构（自定义 class + 点击交互）。

**目标**：

- [ ] `blockSplitter` 识别 `<details>` … `</details>`（含 `<summary>`），块内空行不切分；
      序列化 round-trip 不变（只改切分，不改文本）。
- [ ] `<summary>` 样式适配主题（光标、箭头/三角形、标题行可点击），内容区支持嵌套
      markdown / 公式 / 代码块。
- [ ] `:::{dropdown} Title` + `:open:` 选项 → 渲染为真正的 `<details>`（替换当前静态 admonition）。
- [ ] 单测：`splitBlocks` 保块（含空行、嵌套列表、公式）+ renderer HTML 输出；
      冒烟：笔记本里点击展开/收起、折叠状态下滚动与复制正常。
- [ ] 文档：README 功能列表 + CHANGELOG 条目。

**风险**：VS Code 渲染器沙箱可能过滤 HTML；`<details>` 的 `open` 属性在预览重渲染时是否保持需验证。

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
