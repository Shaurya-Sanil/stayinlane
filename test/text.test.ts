import { describe, expect, it } from 'vitest';
import {
  estimateTokens,
  normalizeText,
  slugify,
  splitSections,
  withTrailingNewline,
} from '../src/core/text.js';

describe('normalizeText', () => {
  it('turns Windows line endings into \\n and drops a byte-order mark', () => {
    const byteOrderMark = String.fromCharCode(0xfeff);
    expect(normalizeText(`${byteOrderMark}a\r\nb\rc\n`)).toBe('a\nb\nc\n');
  });
});

describe('withTrailingNewline', () => {
  it.each([
    ['abc', 'abc\n'],
    ['abc\n', 'abc\n'],
    ['abc\n\n\n', 'abc\n'],
  ])('%j -> %j', (input, expected) => {
    expect(withTrailingNewline(input)).toBe(expected);
  });
});

describe('slugify', () => {
  it.each([
    ['Login page', 'login-page'],
    ['  Login page: v2!  ', 'login-page-v2'],
    ['API / auth (JWT)', 'api-auth-jwt'],
    ['🚀🚀', 'task'],
  ])('%j -> %j', (title, expected) => {
    expect(slugify(title)).toBe(expected);
  });

  it('cuts long titles to 40 characters without a trailing dash', () => {
    const slug = slugify('a very long title that keeps going and going and going');
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('estimateTokens', () => {
  it('counts about one token per 4 characters, rounding up', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('abcde')).toBe(2);
  });
});

describe('splitSections', () => {
  it('splits markdown on "## " headings', () => {
    const sections = splitSections('# Rules\nintro\n## Naming\nuse camelCase\n## Git\nsmall PRs\n');
    expect(sections.map((section) => section.heading)).toEqual(['Naming', 'Git']);
    expect(sections[0]?.content).toBe('## Naming\nuse camelCase\n');
  });
});
