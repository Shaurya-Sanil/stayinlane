// Argument parsing helpers. We use Node's built-in `parseArgs` (no dependency);
// these helpers turn its errors into our friendly "Error:" / "Fix:" format.

import { UsageError } from '../core/errors.js';

/**
 * Runs a parseArgs call and turns a mistake (unknown flag, missing value)
 * into a UsageError that shows the command's usage as the fix.
 */
export function parseOrExplain<T>(usage: string, parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Node's messages can be long; the first sentence says what's wrong.
    const firstSentence = message.split('. ')[0] ?? message;
    throw new UsageError(firstSentence.replace(/\.$/, '').toLowerCase(), firstUsageLine(usage));
  }
}

/** Throws a UsageError for a missing positional argument. */
export function requireArg(value: string | undefined, what: string, usage: string): string {
  if (value === undefined || value.trim() === '') {
    throw new UsageError(`missing ${what}`, firstUsageLine(usage));
  }
  return value.trim();
}

/** "a, b,c" -> ["a", "b", "c"] */
export function splitList(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

function firstUsageLine(usage: string): string {
  return usage.split('\n')[0] ?? usage;
}
