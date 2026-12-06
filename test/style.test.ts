// The color rules in src/cli/style.ts. styleText reads FORCE_COLOR on every
// call, so each test turns color on or off just for itself.

import { stripVTControlCharacters } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dim, paint, question, success } from '../src/cli/style.js';

const ESC = '\u001b[';

describe('with color (a terminal)', () => {
  beforeEach(() => {
    process.env.FORCE_COLOR = '1';
  });
  afterEach(() => {
    delete process.env.FORCE_COLOR;
  });

  it('colors only the label, and the command after Fix/Next in bold', () => {
    const line = paint('Fix: npx stayonlane sync   (then try again)');
    expect(line).toBe(
      `${ESC}1m${ESC}36mFix:${ESC}39m${ESC}22m ${ESC}1mnpx stayonlane sync   (then try again)${ESC}22m`,
    );
  });

  it('knows each label, and "Next steps:" is not mistaken for "Next:"', () => {
    const text = paint(
      ['Error: a', 'Warning: b', 'Next: c', 'Then: d', 'OK: e', 'Next steps:'].join('\n'),
    );
    const lines = text.split('\n');
    expect(lines[0]).toContain(`${ESC}31mError:`);
    expect(lines[1]).toContain(`${ESC}33mWarning:`);
    expect(lines[2]).toContain(`${ESC}36mNext:`);
    expect(lines[3]).toContain(`${ESC}36mThen:`);
    expect(lines[4]).toContain(`${ESC}32mOK:`);
    expect(lines[5]).toBe(`${ESC}1m${ESC}36mNext steps:${ESC}39m${ESC}22m`);
  });

  it('leaves other lines and labels in the middle of a line alone', () => {
    expect(paint('Your lanes: web')).toBe('Your lanes: web');
    expect(paint('  Fix: indented, so not a label')).toBe('  Fix: indented, so not a label');
  });

  it('dims the hint at the end of a question', () => {
    expect(question('Apply this plan? (y/N)')).toBe(
      `${ESC}1mApply this plan?${ESC}22m ${ESC}2m(y/N)${ESC}22m`,
    );
    expect(question('Project name')).toBe(`${ESC}1mProject name${ESC}22m`);
  });

  it('never changes the text, only adds color', () => {
    const lines = ['Error: x', 'Fix: y z', 'Next: a', 'plain', ''];
    expect(stripVTControlCharacters(paint(lines.join('\n')))).toBe(lines.join('\n'));
    expect(stripVTControlCharacters(question('What? (Enter to skip)'))).toBe(
      'What? (Enter to skip)',
    );
    expect(success('')).toBe('');
  });
});

describe('without color (a pipe, an AI tool, CI)', () => {
  it('returns the text unchanged', () => {
    const text = 'Error: x\nFix: y\nNext: z';
    expect(paint(text)).toBe(text);
    expect(success('Shared')).toBe('Shared');
    expect(dim('(optional)')).toBe('(optional)');
    expect(question('Apply? (y/N)')).toBe('Apply? (y/N)');
  });
});
