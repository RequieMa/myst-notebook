/**
 * Frontmatter metadata card for the notebook renderer.
 *
 * Without help, markdown-it parses a leading YAML block as a thematic break
 * plus a setext heading, so a Jupyter Book document opens with an `<hr>` and a
 * giant `<h2>` full of raw YAML. This installs a metadata card instead:
 * a `--- … ---` block at the very top of the document is stripped from the
 * source and rendered as one compact card (title / subtitle / author / date /
 * kernel).
 *
 * Mechanism — same shape as the rest of mystRenderer.ts:
 *  1. `md.parse` is monkey-patched (VS Code's markdown-it renderer calls
 *     `md.parse()` on the cell source directly; this is the same hook the
 *     `:::` normalization uses). The pure `parseFrontmatter` decides whether
 *     the document opens with frontmatter; the card data is stashed in `env`.
 *  2. A private sentinel line is prepended to the remaining body and a block
 *     rule turns it into a single `myst_frontmatter` token; the body is
 *     otherwise parsed natively (headings, math, admonitions all work).
 *
 * `parseFrontmatter` in src/core is the single source of truth, so the
 * renderer and any extension-host consumer can never disagree about what
 * counts as frontmatter.
 *
 * Bundled for the notebook webview (browser/ESM) — no Node APIs. That is why
 * src/core/frontmatter.ts parses YAML with `yaml` instead of `gray-matter`
 * (whose loader touches `fs`/`Buffer`).
 */

import type MarkdownIt from 'markdown-it';
import { frontmatterCard, parseFrontmatter } from '../src/core/frontmatter';
import type { FrontmatterCard } from '../src/core/frontmatter';

/**
 * Placeholder line standing in for the stripped frontmatter block.
 * Uses a private-use code point so it can never collide with real prose
 * (markdown-it's `normalize` rule rewrites NUL bytes, so NUL is out).
 */
const SENTINEL = '\uE000myst-frontmatter\uE000';

/** `env` key carrying the card data from the patched `parse` to the block rule. */
const ENV_CARD = '_mystFrontmatterCard';

/**
 * Install frontmatter handling into a live markdown-it instance.
 * Documents without a leading frontmatter block are passed through untouched.
 */
export function installFrontmatter(md: MarkdownIt): void {
  // Block rule: consume the sentinel and emit one `myst_frontmatter` token.
  // Registered just before `hr` — after `fence`/`code`/`blockquote`, so it only
  // ever sees top-level lines, and before `paragraph`, which would otherwise
  // swallow the sentinel as text.
  const blockRule: Parameters<typeof md.block.ruler.push>[1] = (
    state,
    startLine,
    _endLine,
    silent
  ) => {
    const start = state.bMarks[startLine] + state.tShift[startLine];
    const line = state.src.slice(start, state.eMarks[startLine]).trim();
    if (line !== SENTINEL) return false;
    if (silent) return true;

    state.line = startLine + 1;
    const card = (state.env as Record<string, unknown> | undefined)?.[ENV_CARD] as
      | FrontmatterCard
      | undefined;
    if (!card) return true; // no card payload → just drop the sentinel

    const token = state.push('myst_frontmatter', 'div', 0);
    token.block = true;
    token.map = [startLine, state.line];
    token.meta = { card };
    return true;
  };

  try {
    md.block.ruler.before('hr', 'myst_frontmatter', blockRule);
  } catch {
    // No `hr` rule in this preset — fall back to "before paragraph" (always present).
    md.block.ruler.before('paragraph', 'myst_frontmatter', blockRule);
  }

  md.renderer.rules['myst_frontmatter'] = (tokens, idx) =>
    renderCard(md, (tokens[idx].meta as { card?: FrontmatterCard } | null)?.card);

  // Source normalization: strip the frontmatter block, remember the card.
  const origParse = md.parse.bind(md);
  (md as any).parse = (src: string, env?: Record<string, unknown>) => {
    const parsed = parseFrontmatter(src);
    if (!parsed) return origParse(src, env); // no frontmatter → nothing to do

    const card = frontmatterCard(parsed.data);
    if (!card.title && !card.subtitle && card.fields.length === 0) {
      // Frontmatter exists but has nothing we display (e.g. only `orphan: true`):
      // drop the block rather than rendering raw YAML.
      return origParse(parsed.body, env);
    }

    const scope: Record<string, unknown> = env ?? {};
    const hadCard = Object.prototype.hasOwnProperty.call(scope, ENV_CARD);
    const previous = scope[ENV_CARD];
    scope[ENV_CARD] = card;
    try {
      return origParse(`${SENTINEL}\n${parsed.body}`, scope);
    } finally {
      if (hadCard) scope[ENV_CARD] = previous;
      else delete scope[ENV_CARD];
    }
  };
}

/**
 * Compact metadata card. Styling mirrors the admonition look in
 * mystRenderer.ts (muted background, 4px left border, small padding) and is
 * inline so it needs no stylesheet — the webview sandbox may not carry ours.
 */
function renderCard(md: MarkdownIt, card: FrontmatterCard | undefined): string {
  if (!card) return '';
  const esc = (s: string) => md.utils.escapeHtml(s);

  const title = card.title
    ? `<div style="font-size: 1.25em; font-weight: 600; line-height: 1.3;">${esc(card.title)}</div>\n`
    : '';
  const subtitle = card.subtitle
    ? `<div style="font-size: 0.95em; font-style: italic; color: #636e72; margin-top: 2px;">${esc(
        card.subtitle
      )}</div>\n`
    : '';
  const rows = card.fields
    .map(
      (field) =>
        `<div style="font-size: 0.85em; color: #636e72; margin-top: 4px;"><span style="font-weight: 600;">${esc(
          field.label
        )}:</span> ${esc(field.value)}</div>\n`
    )
    .join('');

  return `<div class="myst-frontmatter" style="border-left: 4px solid #b2bec3; background: rgba(178,190,195,0.10); padding: 8px 16px; margin: 8px 0; border-radius: 0 4px 4px 0;">
<div style="font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #636e72; margin-bottom: 4px;">📄 Document metadata</div>
${title}${subtitle}${rows}</div>
`;
}
