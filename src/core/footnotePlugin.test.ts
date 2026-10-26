import { describe, it, expect } from 'vitest';
import MarkdownIt from 'markdown-it';
import { installFootnotes } from '../../renderer/footnotePlugin';

const DOC = 'ref[^1]\n\n[^1]: the note';

describe('installFootnotes', () => {
  it('renders a footnote ref and its definition as footnote markup', () => {
    const md = new MarkdownIt();
    installFootnotes(md);

    const html = md.render(DOC);

    expect(html).toContain('footnote');
    expect(html).toContain('the note');
  });

  it('leaves footnote syntax as literal text when the plugin is not installed', () => {
    const md = new MarkdownIt();

    const html = md.render(DOC);

    expect(html).not.toContain('footnote');
    expect(html).toContain('[^1]');
  });
});
