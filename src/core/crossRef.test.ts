import { describe, it, expect } from 'vitest';
import MarkdownIt from 'markdown-it';
import { collectLabels, formatEquationRef } from './crossRef';
import { activate } from '../../renderer/mystRenderer';

describe('collectLabels — section targets', () => {
  it('collects a (name)= target on its own line as a heading label', () => {
    const labels = collectLabels('(sec-model)=\n## A model\n');
    expect(labels.get('sec-model')).toEqual({ kind: 'heading' });
  });

  it('collects a target with leading indentation', () => {
    const labels = collectLabels('  (sec-model)=\n');
    expect(labels.get('sec-model')).toEqual({ kind: 'heading' });
  });

  it('ignores lines that are not whole-line targets', () => {
    const labels = collectLabels('(a) not a target\nplain text (b)=\n');
    expect(labels.size).toBe(0);
  });
});

describe('collectLabels — equations', () => {
  it('numbers labeled equations in document order, skipping unlabeled', () => {
    const text = [
      '$$ a = 1 $$', // unlabeled
      '',
      '$$ b = 2 $$ (eq-b)', // 1
      '',
      '$$',
      'c = 3',
      '$$ (eq-c)', // 2
      '',
      '$$ d = 4 $$', // unlabeled
    ].join('\n');
    const labels = collectLabels(text);
    expect(labels.get('eq-b')).toEqual({ kind: 'equation', number: 1 });
    expect(labels.get('eq-c')).toEqual({ kind: 'equation', number: 2 });
    expect(labels.size).toBe(2);
  });

  it('collects a multi-line labeled closer', () => {
    const labels = collectLabels('$$\ny = x\n$$ (eq-1)\n');
    expect(labels.get('eq-1')).toEqual({ kind: 'equation', number: 1 });
  });

  it('collects a single-line labeled equation', () => {
    const labels = collectLabels('$$ y = x $$ (eq-1)\n');
    expect(labels.get('eq-1')).toEqual({ kind: 'equation', number: 1 });
  });

  it('ignores empty equation labels', () => {
    const labels = collectLabels('$$ y = x $$ ()\n');
    expect(labels.size).toBe(0);
  });
});

describe('formatEquationRef', () => {
  const labels = new Map([
    ['eq-1', { kind: 'equation' as const, number: 1 }],
    ['sec-a', { kind: 'heading' as const }],
  ]);

  it('returns (N) for a known equation label', () => {
    expect(formatEquationRef('eq-1', labels)).toBe('(1)');
  });

  it('returns null for unknown labels', () => {
    expect(formatEquationRef('nope', labels)).toBeNull();
  });

  it('returns null for heading labels', () => {
    expect(formatEquationRef('sec-a', labels)).toBeNull();
  });
});

describe('forward references', () => {
  it('resolves a label defined later in the document', () => {
    const text = 'Equation {eq}`eq-late`.\n\n$$ x $$ (eq-late)\n';
    const labels = collectLabels(text);
    expect(formatEquationRef('eq-late', labels)).toBe('(1)');
  });
});

async function buildRenderer(): Promise<MarkdownIt> {
  let md: MarkdownIt = new MarkdownIt();
  await activate({
    getRenderer: async () => ({
      extendMarkdownIt(fn: (m: MarkdownIt) => MarkdownIt) {
        md = fn(md);
      },
    }),
  });
  return md;
}

describe('renderer integration', () => {
  it('renders a labeled equation with an id and a right-aligned number', async () => {
    const md = await buildRenderer();
    const html = md.render('$$ a = 1 $$\n\n$$ b = 2 $$ (eq-b)\n', {});
    expect(html).toContain('id="eq-b"');
    expect(html).toContain('class="myst-math-block"');
    expect(html).toContain('class="myst-math-number">(1)</span>');
  });

  it('leaves unlabeled equations without a number or wrapper', async () => {
    const md = await buildRenderer();
    const html = md.render('$$ a = 1 $$\n', {});
    expect(html).not.toContain('myst-math-number');
    expect(html).not.toContain('myst-math-block');
  });

  it('does not render (name)= target lines and attaches the id to the heading', async () => {
    const md = await buildRenderer();
    const html = md.render('(sec-model)=\n## A small model\n\nSee [](#sec-model).\n', {});
    expect(html).not.toContain('(sec-model)=');
    expect(html).toContain('<h2 id="sec-model">');
  });

  it('resolves a forward {eq} reference to its equation number', async () => {
    const md = await buildRenderer();
    const html = md.render(
      'Equation {eq}`eq-c` will be evaluated.\n\n$$ b $$ (eq-b)\n\n$$ c $$ (eq-c)\n',
      {}
    );
    expect(html).toContain('<a href="#eq-c">(2)</a>');
  });

  it('leaves unknown {eq} references unchanged', async () => {
    const md = await buildRenderer();
    const html = md.render('Equation {eq}`nope`.\n', {});
    expect(html).toContain('{eq}`nope`');
  });
});
