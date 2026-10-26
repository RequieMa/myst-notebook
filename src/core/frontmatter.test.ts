import { describe, it, expect } from 'vitest';
import matter from 'gray-matter';
import { parseFrontmatter, frontmatterCard } from './frontmatter';

describe('parseFrontmatter — with a leading `--- … ---` block', () => {
  it('returns the parsed fields and the remaining body', () => {
    const src = [
      '---',
      'title: Statistical Dynamics',
      'subtitle: A Field Guide',
      'author:',
      '  - Ada Lovelace',
      '  - Grace Hopper',
      'date: 2024-01-31',
      'kernelspec:',
      '  name: python3',
      '  display_name: Python 3',
      '---',
      'body text',
      '',
    ].join('\n');

    const parsed = parseFrontmatter(src);
    expect(parsed).not.toBeNull();
    expect(parsed!.data.title).toBe('Statistical Dynamics');
    expect(parsed!.data.subtitle).toBe('A Field Guide');
    expect(parsed!.data.author).toEqual(['Ada Lovelace', 'Grace Hopper']);
    expect(parsed!.data.kernelspec).toEqual({ name: 'python3', display_name: 'Python 3' });
    expect(parsed!.body).toBe('body text\n');
  });

  it('keeps the blank line that follows the closing fence in the body', () => {
    const src = '---\ntitle: T\n---\n\n# Heading\n';
    const parsed = parseFrontmatter(src);
    expect(parsed!.data).toEqual({ title: 'T' });
    expect(parsed!.body).toBe('\n# Heading\n');
  });

  it('accepts a document that ends immediately after the closing fence', () => {
    const parsed = parseFrontmatter('---\ntitle: T\n---');
    expect(parsed!.data).toEqual({ title: 'T' });
    expect(parsed!.body).toBe('');
  });

  it('accepts an empty frontmatter block', () => {
    const parsed = parseFrontmatter('---\n---\nbody\n');
    expect(parsed).not.toBeNull();
    expect(parsed!.data).toEqual({});
    expect(parsed!.body).toBe('body\n');
  });

  it('tolerates trailing whitespace on the fences', () => {
    const parsed = parseFrontmatter('---   \ntitle: T\n---   \nbody\n');
    expect(parsed!.data).toEqual({ title: 'T' });
    expect(parsed!.body).toBe('body\n');
  });
});

describe('parseFrontmatter — agrees with gray-matter (the reference parser)', () => {
  // The renderer runs in a browser webview, so the pure module parses YAML
  // with `yaml` instead of `gray-matter` (which needs Node's Buffer/fs).
  // This cross-check pins the two to the same result so the substitution
  // can't drift silently.
  const fixtures = [
    "---\ntitle: T\nauthor:\n  - Ada\n  - Grace\ndate: '2024-01-31'\n---\nbody\n",
    '---\ntitle: T\n---\n\n# Heading\n',
    '---\n---\nbody\n',
    '# no frontmatter\n',
    '---\ntitle: T\nbody\n',
  ];

  for (const fixture of fixtures) {
    it(`matches for ${JSON.stringify(fixture.slice(0, 24))}`, () => {
      const ours = parseFrontmatter(fixture);

      // gray-matter throws on an unterminated block (it swallows `---` as
      // frontmatter and then fails to parse the prose as YAML); we return
      // null there so the source renders as ordinary markdown.
      let reference: matter.GrayMatterFile<string> | undefined;
      try {
        reference = matter(fixture);
      } catch {
        reference = undefined;
      }
      if (!reference) {
        expect(ours).toBeNull();
        return;
      }

      const hasReference = reference.matter.trim() !== '' || reference.isEmpty;
      expect(ours !== null).toBe(hasReference);
      if (ours) {
        expect(ours.data).toStrictEqual(reference.data);
        expect(ours.body).toBe(reference.content);
      }
    });
  }
});

describe('parseFrontmatter — no frontmatter', () => {
  it('returns null for an empty document', () => {
    expect(parseFrontmatter('')).toBeNull();
  });

  it('returns null for a whitespace-only document', () => {
    expect(parseFrontmatter('\n\n  \n')).toBeNull();
  });

  it('returns null for plain prose', () => {
    expect(parseFrontmatter('# Title\n\nSome prose.\n')).toBeNull();
  });

  it('returns null when the `---` block does not start the document', () => {
    expect(parseFrontmatter('intro line\n---\ntitle: T\n---\nbody\n')).toBeNull();
  });

  it('returns null for a `---` thematic break without a closer', () => {
    expect(parseFrontmatter('---\ntitle: T\nbody\n')).toBeNull();
  });

  it('returns null for a bare `---`', () => {
    expect(parseFrontmatter('---\n')).toBeNull();
  });

  it('does not treat a `----` line as a fence opener', () => {
    expect(parseFrontmatter('----\ntitle: T\n----\nbody\n')).toBeNull();
  });

  it('returns null when the YAML is invalid (no throw)', () => {
    expect(parseFrontmatter('---\nbad: [unclosed\n---\nbody\n')).toBeNull();
  });

  it('returns null when the block parses to a scalar instead of a map', () => {
    expect(parseFrontmatter('---\njust some prose\n---\nbody\n')).toBeNull();
  });
});

describe('frontmatterCard', () => {
  it('collects title, subtitle, author, date, source and kernel', () => {
    const card = frontmatterCard({
      title: 'Statistical Dynamics',
      subtitle: 'A Field Guide',
      author: ['Ada Lovelace', 'Grace Hopper'],
      date: new Date('2024-01-31T00:00:00.000Z'),
      source: 'https://gist.github.com/calebx89/abc',
      kernelspec: { name: 'python3', display_name: 'Python 3 (ipykernel)' },
    });

    expect(card.title).toBe('Statistical Dynamics');
    expect(card.subtitle).toBe('A Field Guide');
    expect(card.fields).toEqual([
      { label: 'Author', value: 'Ada Lovelace, Grace Hopper' },
      { label: 'Date', value: '2024-01-31' },
      { label: 'Source', value: 'https://gist.github.com/calebx89/abc' },
      { label: 'Kernel', value: 'Python 3 (ipykernel) — python3' },
    ]);
  });

  it('includes a source URL as a Source field', () => {
    expect(frontmatterCard({ source: 'https://gist.github.com/calebx89/x' }).fields).toEqual([
      { label: 'Source', value: 'https://gist.github.com/calebx89/x' },
    ]);
  });

  it('normalizes a string author and an author list of {name} objects', () => {
    expect(frontmatterCard({ author: 'Ada' }).fields).toEqual([
      { label: 'Author', value: 'Ada' },
    ]);
    expect(frontmatterCard({ author: [{ name: 'Ada' }, { name: 'Grace' }] }).fields).toEqual([
      { label: 'Author', value: 'Ada, Grace' },
    ]);
    expect(frontmatterCard({ author: { name: 'Ada' } }).fields).toEqual([
      { label: 'Author', value: 'Ada' },
    ]);
  });

  it('falls back to the kernelspec name when there is no display_name', () => {
    expect(frontmatterCard({ kernelspec: { name: 'python3' } }).fields).toEqual([
      { label: 'Kernel', value: 'python3' },
    ]);
  });

  it('keeps a string date as-is', () => {
    expect(frontmatterCard({ date: 'January 2024' }).fields).toEqual([
      { label: 'Date', value: 'January 2024' },
    ]);
  });

  it('returns an empty card for empty or unrecognized metadata', () => {
    expect(frontmatterCard({})).toEqual({ fields: [] });
    expect(frontmatterCard({ orphan: true })).toEqual({ fields: [] });
  });
});
