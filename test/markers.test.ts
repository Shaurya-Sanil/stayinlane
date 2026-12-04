import { describe, expect, it } from 'vitest';
import { blockBody, removeBlock, upsertBlock } from '../src/core/markers.js';

const NOTE = 'generated';

describe('upsertBlock', () => {
  it('creates a file that only has our block', () => {
    expect(upsertBlock(null, 'html', NOTE, 'hello', 'top')).toBe(
      '<!-- stayinlane:start (generated) -->\nhello\n<!-- stayinlane:end -->\n',
    );
  });

  it("puts a new block above the user's text and leaves their text alone", () => {
    const result = upsertBlock('# My notes\nkeep me\n', 'html', NOTE, 'hello', 'top');
    expect(result).toBe(
      '<!-- stayinlane:start (generated) -->\nhello\n<!-- stayinlane:end -->\n\n# My notes\nkeep me\n',
    );
  });

  it('replaces only our old block', () => {
    const first = upsertBlock('intro\n', 'hash', NOTE, 'a', 'bottom');
    const second = upsertBlock(`${first}outro\n`, 'hash', NOTE, 'b', 'bottom');
    expect(second).toBe('intro\n\n# stayinlane:start (generated)\nb\n# stayinlane:end\noutro\n');
  });

  it('handles Windows line endings in the existing file', () => {
    const existing =
      '<!-- stayinlane:start (x) -->\r\nold\r\n<!-- stayinlane:end -->\r\n\r\nmine\r\n';
    expect(upsertBlock(existing, 'html', NOTE, 'new', 'top')).toBe(
      '<!-- stayinlane:start (generated) -->\nnew\n<!-- stayinlane:end -->\n\nmine\n',
    );
  });
});

describe('removeBlock', () => {
  it('removes our block and the blank line next to it', () => {
    const withBlock = upsertBlock('mine\n', 'html', NOTE, 'x', 'top');
    expect(removeBlock(withBlock, 'html')).toBe('mine\n');
  });

  it('returns null when nothing else is left, so the file can be deleted', () => {
    expect(removeBlock(upsertBlock(null, 'html', NOTE, 'x', 'top'), 'html')).toBeNull();
  });
});

describe('blockBody', () => {
  it('returns just the text between the markers', () => {
    const text = upsertBlock('mine\n', 'html', NOTE, 'line 1\nline 2', 'top');
    expect(blockBody(text, 'html')).toBe('line 1\nline 2\n');
  });
});
