/**
 * YAML frontmatter extraction — pure, no VS Code types.
 *
 * A Jupyter Book / MyST document may open with a YAML metadata block:
 *
 *     ---
 *     title: Statistical Dynamics
 *     author: Ada Lovelace
 *     ---
 *
 * markdown-it (and therefore the notebook renderer) has no notion of
 * frontmatter: `---` parses as a thematic break and the following
 * `key: value` lines as a setext heading, so the metadata shows up as an
 * `<hr>` plus a giant `<h2>` full of YAML. `parseFrontmatter` is the single
 * source of truth for "does this document start with frontmatter, what are
 * the fields, and what is left over" — shared by the renderer's metadata card
 * and by any future extension-host consumer.
 *
 * Why the `yaml` package rather than `gray-matter`: the renderer runs inside
 * the notebook webview (a browser sandbox with no Node globals), and
 * gray-matter's `to-file` calls `Buffer.from()` on every parse and requires
 * `fs` at load time. `yaml` is pure JS, already a dependency (used by the
 * knowledge-graph parser), and yields the same data for the same block — see
 * the equivalence test in frontmatter.test.ts.
 */

import { parse as parseYaml } from 'yaml';

/** Parsed frontmatter metadata plus the document body that follows it. */
export interface FrontmatterParse {
  /** Parsed YAML mapping. `{}` for a present-but-empty frontmatter block. */
  data: Record<string, unknown>;
  /** Everything after the closing `---` fence (leading blank line preserved). */
  body: string;
}

/** A single labelled row in the metadata card. */
export interface FrontmatterField {
  label: string;
  value: string;
}

/** Display-ready shape of the metadata card. */
export interface FrontmatterCard {
  title?: string;
  subtitle?: string;
  fields: FrontmatterField[];
}

/** Frontmatter fence line: exactly three dashes (trailing spaces tolerated). */
const FENCE = '---';

/**
 * Extract the leading `--- … ---` block, if any.
 * Returns the raw YAML block and the remaining body, or null.
 */
function splitFences(text: string): { block: string; body: string } | null {
  if (!text.startsWith(FENCE)) return null;

  const lines = text.split('\n');
  if (lines[0].trim() !== FENCE) return null; // e.g. `----` or `--- prose`

  // The closer is the first subsequent line that is exactly `---`.
  // No closer → this is not frontmatter (e.g. a thematic break up top).
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === FENCE) {
      return {
        block: lines.slice(1, i).join('\n'),
        body: lines.slice(i + 1).join('\n'),
      };
    }
  }
  return null;
}

/** Parse a YAML frontmatter block into a mapping, or null if it isn't one. */
function parseBlock(block: string): Record<string, unknown> | null {
  // A block of only comments / whitespace is a valid, empty frontmatter.
  if (block.replace(/^\s*#.*$/gm, '').trim() === '') return {};

  let value: unknown;
  try {
    value = parseYaml(block);
  } catch {
    return null; // malformed YAML → treat as "no frontmatter", never throw
  }

  // Scalar or sequence documents (`--- \n just some prose \n ---`) are not
  // metadata; only a mapping (or an empty document) counts.
  if (value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/**
 * Parse YAML frontmatter off the top of `text`.
 *
 * Returns `{ data, body }` when the document starts with a well-formed
 * `---` … `---` block, and `null` otherwise (no block, unterminated block,
 * invalid YAML, or a non-mapping block).
 */
export function parseFrontmatter(text: string): FrontmatterParse | null {
  const split = splitFences(text);
  if (!split) return null;

  const data = parseBlock(split.block);
  if (!data) return null;

  return { data, body: split.body };
}

/** Coerce a metadata value to display text (strings, numbers, booleans, dates). */
function toText(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return toIsoDate(value);
  return undefined;
}

/** `YYYY-MM-DD` in UTC; used for YAML-parsed dates. */
function toIsoDate(date: Date): string | undefined {
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
}

/** `author` may be a string, a list of strings, or `{ name }` objects. */
function formatAuthors(value: unknown): string | undefined {
  const one = (candidate: unknown): string | undefined => {
    if (typeof candidate === 'object' && candidate !== null) {
      return toText((candidate as Record<string, unknown>).name);
    }
    return toText(candidate);
  };

  if (Array.isArray(value)) {
    const names = value.map(one).filter((n): n is string => n !== undefined);
    return names.length > 0 ? names.join(', ') : undefined;
  }
  return one(value);
}

/** `date` may be a YAML date/number or a free-form string. */
function formatDate(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (value instanceof Date) return toIsoDate(value);
  return toText(value);
}

/** `kernelspec` is `{ name, display_name }`; show what's available. */
function formatKernel(value: unknown): string | undefined {
  if (typeof value === 'string') return toText(value);
  if (typeof value !== 'object' || value === null) return undefined;

  const spec = value as Record<string, unknown>;
  const name = toText(spec.name);
  const display = toText(spec.display_name);
  if (display && name) return `${display} — ${name}`;
  return display ?? name;
}

/**
 * Project parsed frontmatter `data` onto the fields the metadata card shows.
 * Unknown keys are ignored; absent ones are omitted so the card stays compact.
 */
export function frontmatterCard(data: Record<string, unknown>): FrontmatterCard {
  const card: FrontmatterCard = { fields: [] };

  const title = toText(data.title);
  if (title) card.title = title;

  const subtitle = toText(data.subtitle);
  if (subtitle) card.subtitle = subtitle;

  const author = formatAuthors(data.author);
  if (author) card.fields.push({ label: 'Author', value: author });

  const date = formatDate(data.date);
  if (date) card.fields.push({ label: 'Date', value: date });

  const source = toText(data.source);
  if (source) card.fields.push({ label: 'Source', value: source });

  const kernel = formatKernel(data.kernelspec);
  if (kernel) card.fields.push({ label: 'Kernel', value: kernel });

  return card;
}
