/**
 * Detection helpers for MyST `:::{dropdown}` directives.
 *
 * Kept pure (no VS Code types) so both the extension host (selection handling)
 * and unit tests can share the exact same rule.
 */

/** A line that opens a `:::{dropdown}` directive (three or more colons). */
const DROPDOWN_OPENER = /^\s*:{3,}\s*\{dropdown\}/;
const FENCE = /^\s*(`{3,}|~{3,})/;

/**
 * True when `text` contains a `:::{dropdown}` opener outside of a fenced code
 * block. Used to decide whether a markup cell is a dropdown cell: those cells
 * are selected on click but must not enter edit mode on the first click.
 */
export function containsDropdownDirective(text: string): boolean {
  let fence: string | undefined;
  for (const line of text.split('\n')) {
    const fenceMatch = FENCE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!fence) {
        fence = marker;
      } else if (fence === marker) {
        fence = undefined;
      }
      continue;
    }
    if (!fence && DROPDOWN_OPENER.test(line)) {
      return true;
    }
  }
  return false;
}
