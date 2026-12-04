import { describe, it, expect } from 'vitest';
import { containsDropdownDirective } from './dropdown';

describe('containsDropdownDirective', () => {
  it('matches a dropdown opener at the start of a cell', () => {
    expect(containsDropdownDirective(':::{dropdown} ▶ Proof\n\nbody\n\n:::')).toBe(true);
  });

  it('matches an indented opener and longer fences', () => {
    expect(containsDropdownDirective('  ::::{dropdown} Title\nbody\n::::')).toBe(true);
  });

  it('matches an opener on a later line', () => {
    expect(containsDropdownDirective('intro\n\n:::{dropdown} Title\nbody\n:::')).toBe(true);
  });

  it('does not match other directives', () => {
    expect(containsDropdownDirective(':::{note}\nbody\n:::')).toBe(false);
    expect(containsDropdownDirective(':::{admonition} dropdown\nbody\n:::')).toBe(false);
  });

  it('ignores a dropdown opener inside a fenced code block', () => {
    const text = ['```python', ':::{dropdown} not a directive', '```'].join('\n');
    expect(containsDropdownDirective(text)).toBe(false);
  });
});
