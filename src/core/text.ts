// Small text helpers shared by everything that reads or writes files.

/**
 * Makes text from any OS look the same: removes a UTF-8 byte-order mark and
 * turns Windows (\r\n) and old Mac (\r) line endings into \n. We call this on
 * everything we read, so a teammate's Windows editor can never break parsing.
 */
export function normalizeText(text: string): string {
  const BYTE_ORDER_MARK = 0xfeff;
  const withoutMark = text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text;
  return withoutMark.replace(/\r\n?/g, '\n');
}

/** Ends the text with exactly one newline, so files never differ only by trailing blank lines. */
export function withTrailingNewline(text: string): string {
  return text.replace(/\n*$/, '\n');
}

/**
 * "Login page: v2!" -> "login-page-v2". Used in task file and branch names,
 * so it only produces characters that are safe everywhere (a-z, 0-9, -).
 */
export function slugify(title: string, maxLength = 40, fallback = 'task'): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const shortened = slug.slice(0, maxLength).replace(/-+$/, '');
  // A title with no a-z/0-9 at all (e.g. only emoji) still needs a usable name.
  return shortened === '' ? fallback : shortened;
}

/**
 * Rough token count: about 4 characters per token for English text and code.
 * Good enough to keep always-loaded AI context within budget (docs/SPEC.md section 8).
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export interface MarkdownSection {
  /** The heading text without "## ", e.g. "Frontend". */
  heading: string;
  /** The heading line plus everything up to the next "## " heading. */
  content: string;
}

/** Splits markdown into its "## " sections. Text before the first heading is ignored. */
export function splitSections(markdown: string): MarkdownSection[] {
  const sections: MarkdownSection[] = [];
  let current: MarkdownSection | null = null;

  for (const line of normalizeText(markdown).split('\n')) {
    const heading = /^## +(.+?)\s*$/.exec(line);
    if (heading) {
      current = { heading: heading[1] ?? '', content: '' };
      sections.push(current);
    }
    if (current) {
      current.content += `${line}\n`;
    }
  }
  return sections;
}

/** Cuts text to at most `length` characters, ending in "..." if it was cut. */
export function clipText(text: string, length: number): string {
  return text.length <= length ? text : `${text.slice(0, length - 3).trimEnd()}...`;
}

/**
 * How a renderer marks up parts of its text. Core never knows about
 * terminals: the CLI passes in color functions, and everyone else (tests,
 * the web UI, AI tools) gets the plain default.
 */
export interface TextStyle {
  heading(text: string): string;
  warning(text: string): string;
  dim(text: string): string;
}

export const plainStyle: TextStyle = {
  heading: (text) => text,
  warning: (text) => text,
  dim: (text) => text,
};
