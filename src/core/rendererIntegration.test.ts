import { describe, it, expect } from 'vitest';
import MarkdownIt from 'markdown-it';
import { activate } from '../../renderer/mystRenderer';

async function render(src: string): Promise<string> {
  const md = new MarkdownIt();
  await activate({
    getRenderer: async () => ({ extendMarkdownIt: (fn: (m: MarkdownIt) => MarkdownIt) => fn(md) }),
  });
  return md.render(src, {});
}

describe('renderer integration — footnotes + frontmatter + cross-references wired together', () => {
  it('renders frontmatter card, numbered equation, {eq} link, footnote, and target id together', async () => {
    const src = [
      '---',
      'title: Showcase',
      'author: Your Name',
      '---',
      '',
      '(sec-model)=',
      '## A small model',
      '',
      'Consider:',
      '',
      '$$',
      'y = mx + b',
      '$$ (eq-line)',
      '',
      'See {eq}`eq-line` and [](#sec-model) and a note[^1].',
      '',
      '[^1]: the footnote text',
    ].join('\n');

    const html = await render(src);

    // Frontmatter card (not raw YAML dumped as a setext h2)
    expect(html).toContain('myst-frontmatter');
    expect(html).toContain('Showcase');
    expect(html).not.toContain('title: Showcase');

    // Numbered equation (1) + anchor id
    expect(html).toContain('id="eq-line"');
    expect(html).toContain('>(1)</span>');

    // {eq} role renders as a link with "(1)"
    expect(html).toContain('href="#eq-line"');
    expect(html).toContain('>(1)</a>');

    // Target label attaches id to the heading, no literal "(sec-model)="
    expect(html).toContain('id="sec-model"');
    expect(html).not.toContain('(sec-model)=');

    // Footnote rendered
    expect(html).toContain('footnote');
    expect(html).toContain('the footnote text');
  });
});
