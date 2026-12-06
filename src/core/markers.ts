// Our blocks inside files that also belong to the user (AGENTS.md, CLAUDE.md,
// .gitattributes). We only ever change the text between our markers:
//
//   <!-- stayonlane:start (generated: edit .team/ instead) -->
//   ...our text...
//   <!-- stayonlane:end -->
//
// Everything outside the markers is the user's and is left exactly as it was.

import { OLD_NAME } from './legacy.js';
import { normalizeText, withTrailingNewline } from './text.js';

/** html: for markdown files. hash: for files where "#" starts a comment. */
export type MarkerStyle = 'html' | 'hash';

/** The text every marker block starts with, used to find our blocks. */
export const MARKER_NAME = 'stayonlane:start';
/** The same, from before the rename (src/core/legacy.ts). */
export const OLD_MARKER_NAME = `${OLD_NAME}:start`;

/** The marker lines for a tool name: ours, or the old one. */
function stylesFor(name: string) {
  return {
    html: {
      open: (note: string) => `<!-- ${name}:start (${note}) -->`,
      close: `<!-- ${name}:end -->`,
      prefix: `<!-- ${name}:start`,
    },
    hash: {
      open: (note: string) => `# ${name}:start (${note})`,
      close: `# ${name}:end`,
      prefix: `# ${name}:start`,
    },
  };
}

const STYLES = stylesFor('stayonlane');
const OLD_STYLES = stylesFor(OLD_NAME);

/**
 * Where our block is in `text` (start and end character positions), or null.
 * A block with the old name counts too, so writing ours replaces it.
 */
function findBlock(text: string, style: MarkerStyle): { start: number; end: number } | null {
  return findBlockOf(text, STYLES[style]) ?? findBlockOf(text, OLD_STYLES[style]);
}

function findBlockOf(
  text: string,
  { prefix, close }: { prefix: string; close: string },
): { start: number; end: number } | null {
  // The block must start at the beginning of a line.
  let start: number;
  if (text.startsWith(prefix)) {
    start = 0;
  } else {
    const at = text.indexOf(`\n${prefix}`);
    if (at === -1) {
      return null;
    }
    start = at + 1;
  }
  const closeAt = text.indexOf(close, start);
  if (closeAt === -1) {
    return null;
  }
  const lineEnd = text.indexOf('\n', closeAt);
  return { start, end: lineEnd === -1 ? text.length : lineEnd + 1 };
}

export function makeBlock(style: MarkerStyle, note: string, body: string): string {
  const { open, close } = STYLES[style];
  return `${open(note)}\n${withTrailingNewline(body)}${close}\n`;
}

/**
 * Puts our block into `existing` (or replaces our old block there).
 * New blocks go at the top of markdown files (agents see them first) or at
 * the bottom of .gitattributes (later lines win there).
 */
export function upsertBlock(
  existing: string | null,
  style: MarkerStyle,
  note: string,
  body: string,
  position: 'top' | 'bottom',
): string {
  const block = makeBlock(style, note, body);
  if (existing === null || existing.trim() === '') {
    return block;
  }
  const text = normalizeText(existing);
  const found = findBlock(text, style);
  if (found) {
    return text.slice(0, found.start) + block + text.slice(found.end);
  }
  return position === 'top' ? `${block}\n${text}` : `${withTrailingNewline(text)}\n${block}`;
}

/** Removes our block. Returns null if nothing else is left in the file (so it can be deleted). */
export function removeBlock(existing: string, style: MarkerStyle): string | null {
  const text = normalizeText(existing);
  const found = findBlock(text, style);
  if (!found) {
    return text;
  }
  // Also drop the blank line we added next to the block.
  const before = text.slice(0, found.start).replace(/\n\n$/, '\n');
  const after = text.slice(found.end).replace(/^\n/, '');
  const remaining = before + after;
  return remaining.trim() === '' ? null : remaining;
}

/** The text between our markers, without the marker lines (used to measure token budgets). */
export function blockBody(text: string, style: MarkerStyle): string | null {
  const normalized = normalizeText(text);
  const found = findBlock(normalized, style);
  if (!found) {
    return null;
  }
  const lines = normalized.slice(found.start, found.end).split('\n');
  return lines.slice(1, -2).join('\n') + '\n';
}
