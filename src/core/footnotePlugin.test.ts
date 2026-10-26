import { describe, it, expect } from 'vitest';
import MarkdownIt from 'markdown-it';
import { installFootnotes } from '../../renderer/footnotePlugin';

const DOC = 'ref[^1]\n\n[^1]: the note';

describe('installFootnotes', () => {
  it('renders a footnote ref and its definition as notebook-safe markup', () => {
    const md = new MarkdownIt();
    installFootnotes(md);

    const html = md.render(DOC);

    expect(html).toContain('footnote');
    expect(html).toContain('the note');
    // VS Code's notebook renderer sanitizes <section> and does not navigate
    // #fragment links, so footnotes must render with notebook-safe tags.
    expect(html).not.toContain('<section');
    expect(html).not.toContain('href="#fn');
    expect(html).not.toContain('href="#fnref');
  });

  it('leaves footnote syntax as literal text when the plugin is not installed', () => {
    const md = new MarkdownIt();

    const html = md.render(DOC);

    expect(html).not.toContain('footnote');
    expect(html).toContain('[^1]');
  });
});
