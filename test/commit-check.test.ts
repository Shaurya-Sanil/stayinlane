// Reading "shared: <file>" notes in commit messages (docs/SPEC.md section
// 14.3). People write them one per line, or as a list on one line.

import { describe, expect, it } from 'vitest';
import { notedSharedFiles } from '../src/core/commit-check.js';

describe('notedSharedFiles', () => {
  it('reads one note per line, a list on one line, or a note inside a sentence', () => {
    const noted = notedSharedFiles(
      [
        'T-027: rename',
        '',
        'shared: CLAUDE.md, package.json package-lock.json',
        'Shared: .gitattributes.',
        'Bumped it (shared: README.md)',
      ].join('\n'),
    );
    expect([...noted].sort()).toEqual([
      '.gitattributes',
      'claude.md',
      'package-lock.json',
      'package.json',
      'readme.md',
    ]);
  });

  it('finds nothing in a message without notes', () => {
    expect(notedSharedFiles('T-001: login form\n\nNothing shared here.').size).toBe(0);
  });
});
