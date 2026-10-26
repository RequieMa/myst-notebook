import type MarkdownIt from 'markdown-it';
import markdownItFootnote from 'markdown-it-footnote';

/**
 * Enable Markdown footnotes (`ref[^1]` + `[^1]: note text`) on a markdown-it instance.
 *
 * markdown-it-footnote's default output uses `<section>` and `#fragment` links,
 * but VS Code's notebook renderer sanitizes `<section>` and does not navigate
 * fragment links. So after `md.use(markdownItFootnote)` we override its renderer
 * rules to emit notebook-safe markup:
 *   - `<div class="footnotes">` instead of `<hr>` + `<section>`
 *   - a plain `<sup class="footnote-ref">[n]</sup>` instead of an anchor link
 *   - no `id` attributes and no back-ref links (fragment navigation is a no-op
 *     inside the notebook webview)
 *
 * Kept separate from the renderer so the wiring is unit-testable without a webview.
 */
export function installFootnotes(md: MarkdownIt): void {
  md.use(markdownItFootnote);

  // Capture markdown-it-footnote's own caption helper so the superscript keeps
  // its `[n]` numbering without re-implementing the subId logic.
  const caption = md.renderer.rules.footnote_caption;

  md.renderer.rules.footnote_ref = (tokens, idx, options, env, self) => {
    const cap = caption ? caption(tokens, idx, options, env, self) : '';
    return `<sup class="footnote-ref">${cap}</sup>`;
  };
  md.renderer.rules.footnote_block_open = () =>
    '<div class="footnotes">\n<ol class="footnotes-list">\n';
  md.renderer.rules.footnote_block_close = () => '</ol>\n</div>\n';
  md.renderer.rules.footnote_open = () => '<li class="footnote-item">';
  md.renderer.rules.footnote_anchor = () => '';
}
