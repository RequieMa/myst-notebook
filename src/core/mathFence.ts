/**
 * Pure MyST `$$` display-math fence helpers — shared by the block splitter
 * (cell boundaries) and the notebook renderer (markdown-it block rule).
 *
 * A `$$` fence may close with an optional MyST label: `$$ (eq-1)`. Both the
 * splitter and the renderer must treat a labeled closer as terminating the
 * math block, otherwise the rest of the document is swallowed as math content.
 */

export interface MathBlockParse {
  /** Inner math content (fences and label stripped, trimmed). */
  content: string;
  /** Index of the closing fence line, or -1 if the block never closes. */
  closeIndex: number;
  /** MyST label from a `$$ … $$ (label)` closer, if present. */
  label?: string;
}

/** A `$$` fence line: bare `$$`, or `$$ (label)`. Nothing else. */
const FENCE_LINE_RE = /^\$\$(?:\s*\([^)]*\)\s*)?$/;

/** Single-line `$$ … $$` or `$$ … $$ (label)`. */
const SINGLE_LINE_RE = /^\$\$(.*?)\$\$\s*(?:\(([^)]*)\))?\s*$/;

/** A closer carrying a label on its own line: `$$ (label)`. */
const LABELED_CLOSE_RE = /^\$\$\s*\(([^)]*)\)\s*$/;

/**
 * True if `line` (surrounding whitespace stripped) is a display-math fence
 * marker — a bare `$$` or a labeled `$$ (label)`.
 */
export function isMathFenceLine(line: string): boolean {
  return FENCE_LINE_RE.test(line.trim());
}

interface CloseMatch {
  close: boolean;
  /** Text before a bare `$$` closer on the same line (e.g. `y = 5 $$`). */
  contentBefore?: string;
  /** Label from a `$$ (label)` closer. */
  label?: string;
}

/** Classify a body line as a math-block closer (bare, same-line, or labeled). */
function matchMathClose(line: string): CloseMatch {
  const t = line.trim();
  if (t.endsWith('$$')) {
    const idx = line.lastIndexOf('$$');
    return { close: true, contentBefore: line.slice(0, idx) };
  }
  const m = LABELED_CLOSE_RE.exec(t);
  if (m) return { close: true, label: (m[1] || '').trim() || undefined };
  return { close: false };
}

/**
 * Parse a display-math block starting at `start` (a `$$` opener line).
 * Handles single-line `$$…$$`, multi-line `$$…$$`, and the MyST labeled
 * closer `$$ (label)`. `lines` are raw (unindented) source lines; `end` is
 * an exclusive upper bound. Returns null if `lines[start]` is not a `$$` opener.
 */
export function parseMathBlock(
  lines: string[],
  start: number,
  end: number,
): MathBlockParse | null {
  const opener = (lines[start] ?? '').trim();
  if (!opener.startsWith('$$')) return null;

  const single = SINGLE_LINE_RE.exec(opener);
  if (single && (single[1] !== '' || single[2] !== undefined)) {
    return {
      content: single[1].trim(),
      closeIndex: start,
      label: single[2]?.trim() || undefined,
    };
  }

  const buf: string[] = [];
  for (let i = start + 1; i < end; i++) {
    const m = matchMathClose(lines[i] ?? '');
    if (m.close) {
      if (m.contentBefore !== undefined) buf.push(m.contentBefore);
      return { content: buf.join('\n').trim(), closeIndex: i, label: m.label };
    }
    buf.push(lines[i] ?? '');
  }
  return { content: buf.join('\n').trim(), closeIndex: -1, label: undefined };
}
