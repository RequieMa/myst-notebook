import { describe, it, expect } from 'vitest';
import { cellHash } from './cellHash';

describe('cellHash', () => {
  it('is stable for the same text', () => {
    expect(cellHash(':::{dropdown} A\n\nbody\n:::')).toBe(cellHash(':::{dropdown} A\n\nbody\n:::'));
  });

  it('differs for different text', () => {
    expect(cellHash('one')).not.toBe(cellHash('two'));
  });

  it('ignores a trailing newline and CRLF differences', () => {
    expect(cellHash('body\n')).toBe(cellHash('body'));
    expect(cellHash('a\r\nb')).toBe(cellHash('a\nb'));
  });

  it('only contains characters safe for an HTML attribute', () => {
    const hash = cellHash('long proof with $x^2$ and — unicode');
    expect(hash).toMatch(/^[0-9a-z]+$/);
  });
});
