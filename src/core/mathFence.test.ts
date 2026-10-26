import { describe, it, expect } from 'vitest';
import { isMathFenceLine, parseMathBlock } from './mathFence';

describe('isMathFenceLine', () => {
  it('recognizes a bare $$ fence line', () => {
    expect(isMathFenceLine('$$')).toBe(true);
  });

  it('recognizes a labeled $$ (eq-1) fence line', () => {
    expect(isMathFenceLine('$$ (eq-1)')).toBe(true);
  });

  it('recognizes trailing whitespace after $$ and after a label', () => {
    expect(isMathFenceLine('$$  ')).toBe(true);
    expect(isMathFenceLine('$$ (eq-1)  ')).toBe(true);
  });

  it('does not treat a single-line $$x$$ as a fence line', () => {
    expect(isMathFenceLine('$$x$$')).toBe(false);
  });

  it('does not treat prose that ends in $$ as a fence line', () => {
    expect(isMathFenceLine('y = 5 $$')).toBe(false);
  });

  it('does not treat a label with trailing content as a fence line', () => {
    expect(isMathFenceLine('$$ (eq-1) trailing')).toBe(false);
  });
});

describe('parseMathBlock — multi-line', () => {
  it('closes at a labeled $$ (eq-1) closer and extracts the label', () => {
    const parsed = parseMathBlock(['$$', 'y(t) = A', '$$ (eq-1)'], 0, 3);
    expect(parsed).toStrictEqual({ content: 'y(t) = A', closeIndex: 2, label: 'eq-1' });
  });

  it('closes at a bare $$ closer with no label', () => {
    const parsed = parseMathBlock(['$$', 'y(t) = A', '$$'], 0, 3);
    expect(parsed).toStrictEqual({ content: 'y(t) = A', closeIndex: 2, label: undefined });
  });

  it('preserves blank lines inside the block', () => {
    const parsed = parseMathBlock(['$$', 'a = 1', '', 'b = 2', '$$'], 0, 5);
    expect(parsed).toStrictEqual({ content: 'a = 1\n\nb = 2', closeIndex: 4, label: undefined });
  });

  it('keeps the content before a same-line $$ closer (existing behavior)', () => {
    const parsed = parseMathBlock(['$$', 'y = 5 $$'], 0, 2);
    expect(parsed).toStrictEqual({ content: 'y = 5', closeIndex: 1, label: undefined });
  });

  it('reports closeIndex -1 when the block never closes', () => {
    const parsed = parseMathBlock(['$$', 'a = 1'], 0, 2);
    expect(parsed).toStrictEqual({ content: 'a = 1', closeIndex: -1, label: undefined });
  });
});

describe('parseMathBlock — single-line', () => {
  it('parses $$ ... $$ on one line', () => {
    const parsed = parseMathBlock(['$$ y = 5 $$'], 0, 1);
    expect(parsed).toStrictEqual({ content: 'y = 5', closeIndex: 0, label: undefined });
  });

  it('parses $$ ... $$ (label) on one line', () => {
    const parsed = parseMathBlock(['$$ y = 5 $$ (eq-1)'], 0, 1);
    expect(parsed).toStrictEqual({ content: 'y = 5', closeIndex: 0, label: 'eq-1' });
  });
});

describe('parseMathBlock — opener validation', () => {
  it('returns null when the line is not a $$ opener', () => {
    expect(parseMathBlock(['not math'], 0, 1)).toBeNull();
  });
});
