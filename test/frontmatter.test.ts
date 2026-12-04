import { describe, expect, it } from 'vitest';
import { LanesError } from '../src/core/errors.js';
import { parseFrontmatter, stringifyFrontmatter } from '../src/core/frontmatter.js';

describe('parseFrontmatter', () => {
  it('splits the YAML header from the body', () => {
    const result = parseFrontmatter('---\nid: T-001\ntags: [a, b]\n---\nHello\n', 'x.md');
    expect(result.data).toEqual({ id: 'T-001', tags: ['a', 'b'] });
    expect(result.body).toBe('Hello');
  });

  it('accepts Windows line endings', () => {
    const result = parseFrontmatter('---\r\nid: T-001\r\n---\r\nHello\r\n', 'x.md');
    expect(result.data).toEqual({ id: 'T-001' });
    expect(result.body).toBe('Hello');
  });

  it('explains a missing header', () => {
    expect(() => parseFrontmatter('no header here', 'x.md')).toThrow(LanesError);
    expect(() => parseFrontmatter('no header here', 'x.md')).toThrow(/doesn't start with/);
  });

  it('names the file when the YAML is broken', () => {
    expect(() => parseFrontmatter('---\nid: [unclosed\n---\n', 'x.md')).toThrow(
      /x\.md isn't valid YAML/,
    );
  });
});

describe('stringifyFrontmatter', () => {
  it('writes inline lists, skips undefined fields and ends with one newline', () => {
    const text = stringifyFrontmatter({ id: 'T-001', owner: undefined, tags: ['a', 'b'] }, 'Body');
    expect(text).toBe('---\nid: T-001\ntags: [a, b]\n---\nBody\n');
  });

  it('round-trips', () => {
    const text = stringifyFrontmatter({ title: 'Login: page', n: 3 }, 'Line 1\nLine 2');
    const parsed = parseFrontmatter(text, 'x.md');
    expect(parsed.data).toEqual({ title: 'Login: page', n: 3 });
    expect(parsed.body).toBe('Line 1\nLine 2');
  });
});
