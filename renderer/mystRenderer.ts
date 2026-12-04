import type MarkdownIt from 'markdown-it';
import katex from 'katex';
import { KATEX_CSS } from './generated/katexCss';
import { isHtmlComment, renderCommentInline, renderCommentBlock } from '../src/core/mystComment';
import { parseMathBlock } from '../src/core/mathFence';
import { collectLabels, formatEquationRef, type LabelInfo } from '../src/core/crossRef';
import { installFootnotes } from './footnotePlugin';
import { installFrontmatter } from './frontmatterPlugin';
import { cellHash } from '../src/core/cellHash';

/** Minimal subset of VS Code's RendererContext — what we actually use. */
interface RendererContext {
  getRenderer(id: string): Promise<{ extendMarkdownIt(fn: (md: MarkdownIt) => MarkdownIt): void } | undefined>;
  /**
   * Renderer → extension-host messaging. Only present when the renderer
   * contribution declares `requiresMessaging` other than "never".
   */
  onDidReceiveMessage?(listener: (message: unknown) => void): void;
  /** Renderer → extension-host messaging (same `requiresMessaging` gate). */
  postMessage?(message: unknown): void;
}

/**
 * Notebook markup-cell renderer. Extends VS Code's built-in markdown-it with:
 *  - inline `$...$` and block `$$...$$` math (KaTeX)
 *  - MyST `:::{type}` colon-fence directives (admonitions, callouts)
 *  - MyST fence handling: `{code-cell}` shown as plain code; other fences default.
 *
 * Uses the markdown-math pattern: ctx.getRenderer('vscode.markdown-it-renderer')
 * then calls parent.extendMarkdownIt() to hook into the live markdown-it instance.
 * Returning { extendMarkdownIt } from activate() does NOT work — the parent
 * renderer never calls the child's extendMarkdownIt.
 *
 * Bundled for the notebook webview (browser/ESM) → dist/renderer/mystRenderer.js.
 */
export async function activate(ctx: RendererContext) {
  const markdownItRenderer = (await ctx.getRenderer('vscode.markdown-it-renderer')) as
    | { extendMarkdownIt(fn: (md: MarkdownIt) => MarkdownIt): void }
    | undefined;
  if (!markdownItRenderer) {
    throw new Error(`Could not load 'vscode.markdown-it-renderer'`);
  }

  ensureKatexCss();
  ensureCrossRefCss();
  installDropdownInteractions(ctx);

  markdownItRenderer.extendMarkdownIt((md: MarkdownIt) => {
    // Additive plugins: footnotes and frontmatter (each idempotent; frontmatter
    // monkey-patches md.parse, so it must run BEFORE the cross-ref patch below
    // captures md.parse — this keeps the chain compose-correct).
    installFootnotes(md);
    installFrontmatter(md);

    // Source normalization: markdown-it's paragraph rule greedily consumes
    // consecutive non-blank lines, so a `:::` closer immediately after a
    // text line would be swallowed as paragraph content and never reach our
    // block rule.  Insert a blank line before every `:::$` so the closer
    // always lands on its own line after a paragraph break.
    const origParse = md.parse.bind(md);
    (md as any).parse = (src: string, env?: any) => {
      const normalized = src.replace(/([^\n])\n(:::[\s]*)$/gm, '$1\n\n$2');
      env = env || {};
      // Two-pass: collect all cross-reference labels from the full source
      // before parsing, so `{eq}` references (and heading ids) resolve even
      // when the target appears later in the document.
      (env as any).mystLabels = collectLabels(normalized);
      return origParse(normalized, env);
    };

    // Inline math: $...$  (single-dollar, no surrounding space inside the delims)
    md.inline.ruler.after('escape', 'myst_math_inline', (state, silent) => {
      const start = state.pos;
      if (state.src[start] !== '$') return false;
      const end = state.src.indexOf('$', start + 1);
      if (end < 0) return false;
      if (end === start + 1) return false; // empty $$ — not inline math
      if (state.src[start + 1] === ' ') return false;
      const afterClose = state.src[end + 1];
      if (afterClose !== undefined && /\d/.test(afterClose)) return false;
      if (!silent) {
        const token = state.push('myst_math_inline', 'span', 0);
        token.content = state.src.slice(start + 1, end);
      }
      state.pos = end + 1;
      return true;
    });
    md.renderer.rules['myst_math_inline'] = (tokens, idx) =>
      renderMath(tokens[idx].content, false);

    // MyST equation cross-reference role: `{eq}`label`` renders as a link to
    // the numbered equation — `Equation {eq}`eq-1`` reads "Equation (1)".
    // Unknown labels fall back to the original literal text.
    md.inline.ruler.before('backticks', 'myst_eq_ref', (state, silent) => {
      const m = /^\{eq\}`([^`\n]+)`/.exec(state.src.slice(state.pos));
      if (!m) return false;
      if (!silent) {
        const token = state.push('myst_eq_ref', 'text', 0);
        token.content = m[1];
      }
      state.pos += m[0].length;
      return true;
    });
    md.renderer.rules['myst_eq_ref'] = (tokens, idx, _options, env) => {
      const label = tokens[idx].content;
      const labels = (env as any)?.mystLabels as Map<string, LabelInfo> | undefined;
      const ref = labels ? formatEquationRef(label, labels) : null;
      if (ref === null) {
        return `{eq}\`${md.utils.escapeHtml(label)}\``;
      }
      return `<a href="#${md.utils.escapeHtml(label)}">${ref}</a>`;
    };

    // Block math: $$ ... $$ on their own line(s), with an optional MyST
    // `$$ (label)` closer. The pure scanner (parseMathBlock) recognizes the
    // labeled closer so it terminates the block instead of swallowing the
    // rest of the document.
    md.block.ruler.before('fence', 'myst_math_block', (state, startLine, endLine, silent) => {
      const startPos = state.bMarks[startLine] + state.tShift[startLine];
      const max = state.eMarks[startLine];
      const line = state.src.slice(startPos, max).trim();
      if (!line.startsWith('$$')) return false;

      // Collect the raw (unindented) lines and hand off to the pure scanner.
      const lines: string[] = [];
      for (let i = startLine; i < endLine; i++) {
        const p = state.bMarks[i] + state.tShift[i];
        const m = state.eMarks[i];
        lines.push(state.src.slice(p, m));
      }

      const parsed = parseMathBlock(lines, 0, lines.length);
      if (silent) return true;

      const end =
        parsed && parsed.closeIndex >= 0 ? startLine + parsed.closeIndex + 1 : endLine;
      state.line = end;
      const token = state.push('myst_math_block', 'div', 0);
      token.content = parsed ? parsed.content : '';
      if (parsed && parsed.label !== undefined) {
        token.attrSet('id', parsed.label);
      }
      token.map = [startLine, state.line];
      return true;
    });
    md.renderer.rules['myst_math_block'] = (tokens, idx, _options, env) => {
      const token = tokens[idx];
      const label = token.attrGet('id');
      const math = renderMath(token.content, true);
      if (label) {
        const labels = (env as any)?.mystLabels as Map<string, LabelInfo> | undefined;
        const info = labels?.get(label);
        const number = info && info.kind === 'equation' ? info.number : undefined;
        const numberHtml =
          number !== undefined
            ? `<span class="myst-math-number">(${number})</span>`
            : '';
        return `<div id="${md.utils.escapeHtml(label)}" class="myst-math-block">${math}${numberHtml}</div>\n`;
      }
      return math + '\n';
    };

    // MyST section targets: `(name)=` on its own line, immediately above a
    // heading. The line is consumed (a `myst_target` marker token) and a core
    // post-pass attaches the label as the heading's id, so `[](#name)` links
    // resolve to the section.
    md.block.ruler.before('heading', 'myst_target', (state, startLine, endLine, silent) => {
      const startPos = state.bMarks[startLine] + state.tShift[startLine];
      const max = state.eMarks[startLine];
      const line = state.src.slice(startPos, max).trim();
      const m = /^\(([^)\n]+)\)=\s*$/.exec(line);
      if (!m) return false;
      if (silent) return true;
      const label = m[1].trim();
      const token = state.push('myst_target', 'div', 0);
      token.meta = { label };
      token.map = [startLine, startLine + 1];
      state.line = startLine + 1;
      return true;
    });

    md.core.ruler.push('myst_resolve_targets', (state) => {
      const tokens = state.tokens;
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].type !== 'myst_target') continue;
        const label = tokens[i].meta?.label as string | undefined;
        for (let j = i + 1; j < tokens.length; j++) {
          if (tokens[j].type === 'heading_open') {
            if (label) tokens[j].attrSet('id', label);
            break;
          }
        }
        tokens.splice(i, 1);
        i--;
      }
      return true;
    });

    // ::: colon-fence directives (admonitions, callouts, dropdowns, etc.)
    //
    // Uses an open/close TOKEN-PAIR pattern (like markdown-it-container).
    // The inner content between :::{type} and ::: is processed NATIVELY by
    // markdown-it's block parser — headings, code fences, tables, math
    // blocks all get their standard tokens and renderer rules. No nested
    // md.render() call needed.
    //
    // A stack (state.env._mystDirectiveStack) tracks the open directives so a
    // bare ::: closer only matches when we are inside a directive, and emits
    // the close token that fits the opener (`dropdown` → `</details>`).
    md.block.ruler.before('fence', 'myst_colon_fence', (state, startLine, endLine, silent) => {
      const startPos = state.bMarks[startLine] + state.tShift[startLine];
      const max = state.eMarks[startLine];
      const line = state.src.slice(startPos, max).trim();

      const isOpener = /^:{3,}\s*\{/.test(line);
      const isCloser = /^:{3,}$/.test(line);

      if (!isOpener && !isCloser) return false;

      const env = state.env as any;
      const stack: string[] = env._mystDirectiveStack ?? (env._mystDirectiveStack = []);

      // A bare ::: is only a closer if we're inside a directive.
      // Otherwise it's just text (e.g. in a code example about MyST).
      if (isCloser && stack.length === 0) return false;

      if (silent) return true;

      if (isOpener) {
        const match = /^:{3,}\s*\{([^}]*)\}\s*(.*)$/.exec(line);
        const directiveType = (match?.[1] ?? 'note').trim() || 'note';
        const title = (match?.[2] ?? '').trim();
        const isDropdown = directiveType === 'dropdown';

        // MyST directive options follow the opener line. Dropdowns understand
        // `:open:`; consume every leading `:option:` line so none of them leak
        // into the rendered body as literal text.
        let open = false;
        let nextLine = startLine + 1;
        if (isDropdown) {
          while (nextLine < endLine) {
            const p = state.bMarks[nextLine] + state.tShift[nextLine];
            const e = state.eMarks[nextLine];
            const option = /^:([\w-]+):\s*(.*)$/.exec(state.src.slice(p, e).trim());
            if (!option) break;
            if (option[1].toLowerCase() === 'open') {
              open = !/^(false|no|0)$/i.test(option[2].trim());
            }
            nextLine++;
          }
        }

        stack.push(directiveType);

        if (isDropdown) {
          const token = state.push('myst_dropdown_open', 'details', 1);
          token.attrSet('title', title || 'Details');
          // The host and the renderer identify the cell by a hash of its source
          // (the public API does not expose VS Code's internal cell id).
          const cellSource: string =
            (state.env as any)?.outputItem?.text?.() ?? state.src;
          token.attrSet('data-myst-cell', cellHash(cellSource));
          if (open) token.attrSet('open', '');
          token.block = true;
          token.map = [startLine, nextLine];
        } else {
          const token = state.push('myst_admonition_open', 'div', 1);
          token.attrs = [['class', `myst-admonition myst-admonition-${directiveType}`]];
          token.block = true;
          token.map = [startLine, startLine + 1];
        }
        state.line = nextLine;
      } else {
        const closedType = stack.pop();
        const token =
          closedType === 'dropdown'
            ? state.push('myst_dropdown_close', 'details', -1)
            : state.push('myst_admonition_close', 'div', -1);
        token.block = true;
        token.map = [startLine, startLine + 1];
        state.line = startLine + 1;
      }

      return true;
    });

    // Renderer rules for the open/close token pair.
    // Inner content between them is rendered by markdown-it's standard
    // block/inline rules — no need for us to call md.render() at all.

    md.renderer.rules['myst_admonition_open'] = (tokens, idx) => {
      const token = tokens[idx];
      const typeClass = token.attrs?.[0]?.[1] ?? '';
      const typeName = typeClass.replace('myst-admonition myst-admonition-', '');
      const icon = ADMONITION_ICONS[typeName] ?? ADMONITION_ICONS.note;
      const colors = ADMONITION_COLORS[typeName] ?? ADMONITION_COLORS.note;
      return `<div class="myst-admonition myst-admonition-${md.utils.escapeHtml(typeName)}" style="border-left: 4px solid ${colors.border}; background: ${colors.bg}; padding: 8px 16px; margin: 8px 0; border-radius: 0 4px 4px 0;">
<div style="font-weight: 600; color: ${colors.title}; margin-bottom: 4px;">${icon} ${md.utils.escapeHtml(typeName.toUpperCase())}</div>
<div class="myst-admonition-body">`;
    };

    md.renderer.rules['myst_admonition_close'] = () => {
      return '</div></div>\n';
    };

    // MyST `:::{dropdown} Title` → native `<details>`/`<summary>`.
    //
    // No JavaScript and no raw HTML in the source: the browser provides the
    // toggle behavior and keyboard accessibility. `:open:` maps to the native
    // `open` attribute. Styling uses VS Code theme variables with fallbacks so
    // it follows the active theme in the notebook's shadow root.
    md.renderer.rules['myst_dropdown_open'] = (tokens, idx) => {
      const token = tokens[idx];
      const title = md.utils.escapeHtml(token.attrGet('title') || 'Details');
      const open = token.attrGet('open') !== null ? ' open' : '';
      const cell = md.utils.escapeHtml(token.attrGet('data-myst-cell') || '');
      return `<details class="myst-dropdown"${open} tabindex="0" data-myst-cell="${cell}" style="margin: 8px 0; padding: 2px 12px; border-left: 2px solid var(--vscode-textBlockQuote-border, rgba(108,92,231,0.35)); background: var(--vscode-textBlockQuote-background, rgba(108,92,231,0.04)); border-radius: 0 4px 4px 0;">
<summary style="cursor: pointer; font-weight: 600; padding: 4px 0;">${title}</summary>
<div class="myst-dropdown-body" style="padding: 2px 0 4px 16px;">`;
    };

    md.renderer.rules['myst_dropdown_close'] = () => {
      return '</div></details>\n';
    };

    // Fence handling: show {code-cell} blocks as plain code; default otherwise.
    const defaultFence =
      md.renderer.rules.fence ||
      ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
    md.renderer.rules.fence = (tokens, idx, options, env, self) => {
      const info = (tokens[idx].info || '').trim();
      if (info.startsWith('{code-cell}')) {
        return `<pre class="myst-code-cell"><code>${md.utils.escapeHtml(
          tokens[idx].content
        )}</code></pre>`;
      }
      return defaultFence(tokens, idx, options, env, self);
    };

    // HTML comments: render `<!-- ... -->` visibly with their markers.
    // (By default the browser treats them as invisible HTML comment nodes.)
    const defaultHtmlBlock =
      md.renderer.rules.html_block ||
      ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
    const defaultHtmlInline =
      md.renderer.rules.html_inline ||
      ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

    md.renderer.rules.html_block = (tokens, idx, options, env, self) => {
      const content = (tokens[idx].content || '').trim();
      if (isHtmlComment(content)) return renderCommentBlock(content);
      return defaultHtmlBlock(tokens, idx, options, env, self);
    };

    md.renderer.rules.html_inline = (tokens, idx, options, env, self) => {
      const content = (tokens[idx].content || '').trim();
      if (isHtmlComment(content)) return renderCommentInline(content);
      return defaultHtmlInline(tokens, idx, options, env, self);
    };

    return md;
  });
}

/**
 * Interaction glue for `:::{dropdown}` blocks inside the notebook webview.
 *
 * Clicking a dropdown cell follows VS Code's normal path (`clickMarkupCell`), so
 * the cell gets selected. The extension host then deliberately does NOT enter
 * edit mode for dropdown cells; double-click keeps VS Code's native
 * `dblclick → toggleMarkupPreview` behavior and enters edit mode.
 *
 * Arrow keys cannot be handled here: after a click the notebook cell container
 * (not this preview iframe) owns keyboard focus. The host binds Left/Right while
 * a dropdown cell is selected and posts `{ type, cellHash, open }` through
 * renderer messaging; this function applies it to the matching `<details>`.
 *
 * A local keydown handler remains as a fallback for when the iframe itself does
 * own focus (for example after tabbing to a link inside the dropdown).
 */
export function installDropdownInteractions(ctx?: RendererContext): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const win = window as any;
  if (win.__mystDropdownInteractions) return;
  win.__mystDropdownInteractions = true;

  let lastDropdown: HTMLDetailsElement | undefined;

  const pathOf = (event: Event): EventTarget[] => {
    const composedPath = (event as any).composedPath;
    return typeof composedPath === 'function' ? composedPath.call(event) : [];
  };

  const dropdownOf = (event: Event): HTMLDetailsElement | undefined => {
    for (const node of pathOf(event)) {
      if (node instanceof HTMLDetailsElement && node.classList.contains('myst-dropdown')) {
        return node;
      }
    }
    return undefined;
  };

  /** Find the rendered dropdown whose cell source hashes to `hash`. */
  const findDropdownByHash = (hash: string): HTMLDetailsElement | undefined => {
    const roots: (Document | ShadowRoot)[] = [document];
    for (const el of Array.from(document.querySelectorAll('*'))) {
      const shadowRoot = (el as HTMLElement).shadowRoot;
      if (shadowRoot) roots.push(shadowRoot);
    }
    for (const root of roots) {
      for (const candidate of Array.from(root.querySelectorAll('details.myst-dropdown'))) {
        if ((candidate as HTMLElement).getAttribute('data-myst-cell') === hash) {
          return candidate as HTMLDetailsElement;
        }
      }
    }
    return undefined;
  };

  // Remember the last dropdown the user interacted with. The click is NOT
  // stopped: VS Code selects/focuses the cell, which is what the host needs in
  // order to bind the arrow keys.
  document.addEventListener(
    'click',
    (event) => {
      const details = dropdownOf(event);
      if (details) lastDropdown = details;
    },
    true
  );

  // Host-driven toggles (Left/Right keybindings while a dropdown cell is selected).
  ctx?.onDidReceiveMessage?.((message: unknown) => {
    const msg = message as { type?: string; cellHash?: string; open?: boolean };
    if (msg?.type !== 'myst-dropdown-set-open') return;
    const details = (msg.cellHash ? findDropdownByHash(msg.cellHash) : undefined) ?? lastDropdown;
    if (details) details.open = !!msg.open;
    // Ack lets the extension host (and integration tests) verify delivery.
    ctx?.postMessage?.({ type: 'myst-dropdown-ack', cellHash: msg.cellHash });
  });

  // Fallback for when the preview iframe itself owns keyboard focus.
  win.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      const key = event.key;
      const isArrow = key === 'ArrowLeft' || key === 'ArrowRight';
      const isActivate = key === 'Enter' || key === ' ';
      if (!isArrow && !isActivate) return;
      const target = pathOf(event)[0];
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      const details = (dropdownOf(event) ?? lastDropdown) as HTMLDetailsElement | undefined;
      if (!details || !details.isConnected) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      details.open = isArrow ? key === 'ArrowRight' : !details.open;
    },
    true
  );
}

/** Icon/emoji for each admonition type. */
const ADMONITION_ICONS: Record<string, string> = {
  note: '📝',
  warning: '⚠️',
  danger: '🚨',
  error: '❌',
  important: '🔔',
  hint: '💡',
  tip: '💡',
  attention: '👀',
  caution: '⚠️',
  seealso: '🔗',
  admonition: '📝',
};

/** Color scheme for each admonition type. */
const ADMONITION_COLORS: Record<string, { border: string; bg: string; title: string }> = {
  note: { border: '#6c5ce7', bg: 'rgba(108,92,231,0.08)', title: '#5b4cc4' },
  warning: { border: '#fdcb6e', bg: 'rgba(253,203,110,0.12)', title: '#c7a041' },
  danger: { border: '#e17055', bg: 'rgba(225,112,85,0.10)', title: '#c0392b' },
  error: { border: '#e17055', bg: 'rgba(225,112,85,0.10)', title: '#c0392b' },
  important: { border: '#0984e3', bg: 'rgba(9,132,227,0.08)', title: '#0870c4' },
  hint: { border: '#00b894', bg: 'rgba(0,184,148,0.08)', title: '#009b7d' },
  tip: { border: '#00b894', bg: 'rgba(0,184,148,0.08)', title: '#009b7d' },
  attention: { border: '#e17055', bg: 'rgba(225,112,85,0.08)', title: '#c0392b' },
  caution: { border: '#fdcb6e', bg: 'rgba(253,203,110,0.12)', title: '#c7a041' },
  seealso: { border: '#74b9ff', bg: 'rgba(116,185,255,0.08)', title: '#5e9fd4' },
  admonition: { border: '#b2bec3', bg: 'rgba(178,190,195,0.10)', title: '#636e72' },
};

function renderMath(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr, { throwOnError: false, displayMode });
  } catch {
    return displayMode ? `<pre>$$${expr}$$</pre>` : `<code>$${expr}$</code>`;
  }
}

function ensureKatexCss(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('katex-css')) return;
  const style = document.createElement('style');
  style.id = 'katex-css';
  style.textContent = KATEX_CSS;
  document.head.appendChild(style);
}

function ensureCrossRefCss(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('myst-cross-ref-css')) return;
  const style = document.createElement('style');
  style.id = 'myst-cross-ref-css';
  style.textContent = `
.myst-math-block {
  display: flex;
  align-items: center;
}
.myst-math-number {
  margin-left: auto;
  padding-left: 0.75em;
}
`;
  document.head.appendChild(style);
}
