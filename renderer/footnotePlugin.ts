import type MarkdownIt from 'markdown-it';
import markdownItFootnote from 'markdown-it-footnote';

/**
 * Enable Markdown footnotes (`ref[^1]` + `[^1]: note text`) on a markdown-it instance.
 *
 * Kept separate from the renderer so the wiring is unit-testable without a webview.
 */
export function installFootnotes(md: MarkdownIt): void {
  md.use(markdownItFootnote);
}
