/**
 * Pure MyST cross-reference helpers — no VS Code / markdown-it imports.
 *
 * Scans a MyST source document for cross-reference targets:
 *  - Section targets: `(name)=` on its own line, immediately above a heading.
 *  - Equation labels: `$$ … $$ (label)` — only labeled equations are numbered,
 *    1-based in document order.
 *
 * The renderer (renderer/mystRenderer.ts) calls `collectLabels` on the full
 * source BEFORE parsing (two-pass), so `{eq}` references resolve even when
 * they appear before the equation they point at.
 */

export type LabelKind = 'heading' | 'equation';

export interface LabelInfo {
  kind: LabelKind;
  /** 1-based equation number — present only for `kind === 'equation'`. */
  number?: number;
}

/** `(name)=` on its own line. */
const TARGET_RE = /^\(([^)\n]+)\)=\s*$/;

/** Single-line `$$ … $$ (label)`. */
const SINGLE_LINE_EQ_RE = /^\$\$(.*?)\$\$\s*(?:\(([^)\n]*)\))?\s*$/;

/** A labeled closer on its own line: `$$ (label)`. */
const LABELED_CLOSE_RE = /^\$\$\s*\(([^)\n]*)\)\s*$/;

/**
 * Collect every cross-reference label in `text`.
 *
 * Section targets (`(name)=`) are recorded with kind `heading`. Equation
 * labels (`$$ … $$ (label)`) are recorded with kind `equation` and a
 * sequential 1-based number — only labeled equations increment the counter,
 * so unlabeled equations never affect numbering.
 */
export function collectLabels(text: string): Map<string, LabelInfo> {
  const labels = new Map<string, LabelInfo>();
  let eqNumber = 0;

  for (const raw of text.split('\n')) {
    const line = raw.trim();

    const target = TARGET_RE.exec(line);
    if (target) {
      const name = target[1].trim();
      if (name) labels.set(name, { kind: 'heading' });
      continue;
    }

    const single = SINGLE_LINE_EQ_RE.exec(line);
    if (single) {
      const name = (single[2] ?? '').trim();
      if (name) {
        eqNumber++;
        labels.set(name, { kind: 'equation', number: eqNumber });
      }
      continue;
    }

    const labeledClose = LABELED_CLOSE_RE.exec(line);
    if (labeledClose) {
      const name = labeledClose[1].trim();
      if (name) {
        eqNumber++;
        labels.set(name, { kind: 'equation', number: eqNumber });
      }
    }
  }

  return labels;
}

/**
 * Format a `{eq}` role reference as `(N)` for a known equation label.
 * Returns null for unknown labels or non-equation (heading) labels, so the
 * caller can fall back to rendering the original source text unchanged.
 */
export function formatEquationRef(
  label: string,
  labels: Map<string, LabelInfo>,
): string | null {
  const info = labels.get(label);
  if (info && info.kind === 'equation' && typeof info.number === 'number') {
    return `(${info.number})`;
  }
  return null;
}
