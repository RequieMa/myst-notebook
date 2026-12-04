/**
 * Stable hash for a notebook cell's source text.
 *
 * The public Notebook API does not expose VS Code's internal cell id, so the
 * extension host and the preview renderer agree on a cell by hashing the cell
 * source: the host hashes `cell.document.getText()`, the renderer hashes
 * `outputItem.text()` at render time and stamps the value on the dropdown.
 * FNV-1a is enough here (not cryptographic, just a compact identity).
 */
export function cellHash(text: string): string {
  // Tolerate CRLF and a trailing newline: the host's `cell.document.getText()`
  // and the renderer's `outputItem.text()` are expected to match, but
  // normalizing removes any adapter-level newline drift.
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n+$/, '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
