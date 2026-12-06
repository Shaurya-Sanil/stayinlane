// Color on a terminal, plain text everywhere else (docs/SPEC.md section 7).
// Tests read the CLI through a pipe, which is exactly what an AI tool does:
// that must stay plain. FORCE_COLOR stands in for a real terminal.

import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  makeRepo,
  makeTempDir,
  removeDir,
  runCli,
  runCliWithEnv,
  type CliResult,
} from './helpers/sandbox.js';

const ESC = '\u001b[';
const RED = `${ESC}31m`;
const YELLOW = `${ESC}33m`;
const GREEN = `${ESC}32m`;
const CYAN = `${ESC}36m`;
const BOLD = `${ESC}1m`;

const SHAURYA = { name: 'Shaurya', email: 'shaurya@example.com' };

let dir: string;
let repo: string;

beforeAll(async () => {
  dir = await makeTempDir();
  repo = await makeRepo(path.join(dir, 'repo'), SHAURYA, { firstCommit: true });
});

afterAll(async () => {
  await removeDir(dir);
});

/** The same output with every color code taken out. */
function plain(result: CliResult): CliResult {
  return {
    code: result.code,
    stdout: stripVTControlCharacters(result.stdout),
    stderr: stripVTControlCharacters(result.stderr),
  };
}

describe('errors', () => {
  it('are plain through a pipe, as AI tools read them', async () => {
    const result = await runCli(dir, 'brief');
    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/^Error: /);
    expect(result.stderr).toContain('\nFix: ');
    expect(result.stderr).not.toContain(ESC);
  });

  it('get a red Error label and a cyan Fix label on a terminal', async () => {
    const result = await runCliWithEnv(dir, { FORCE_COLOR: '1' }, 'brief');
    expect(result.stderr).toContain(`${BOLD}${RED}Error:`);
    expect(result.stderr).toContain(`${BOLD}${CYAN}Fix:`);
    // The command after "Fix:" is bold, so it stands out from the explanation.
    expect(result.stderr).toMatch(new RegExp(`Fix:\\S* ${ESC.replace('[', '\\[')}1m\\S`));
  });

  it('color never changes the text itself', async () => {
    const piped = await runCli(dir, 'brief');
    const colored = await runCliWithEnv(dir, { FORCE_COLOR: '1' }, 'brief');
    expect(plain(colored)).toEqual(piped);
  });

  it('NO_COLOR turns color off', async () => {
    const result = await runCliWithEnv(dir, { NO_COLOR: '1' }, 'brief');
    expect(result.stderr).not.toContain(ESC);
  });

  it('an unknown command gets the same treatment', async () => {
    const result = await runCliWithEnv(dir, { FORCE_COLOR: '1' }, 'nope');
    expect(result.code).toBe(2);
    expect(result.stderr).toContain(`${BOLD}${RED}Error:`);
    expect(stripVTControlCharacters(result.stderr)).toBe(
      'Error: unknown command "nope".\nFix: stayonlane --help\n',
    );
  });
});

describe('a command that works', () => {
  let colored: CliResult;

  beforeAll(async () => {
    colored = await runCliWithEnv(
      repo,
      { FORCE_COLOR: '1' },
      ...['init', '--yes', '--project', 'Campus Eats', '--member', 'shaurya', '--name', 'Shaurya'],
    );
  });

  it('shows success in green', () => {
    expect(colored.code).toBe(0);
    expect(colored.stdout).toContain(`${GREEN}Set up stayonlane for "Campus Eats".`);
  });

  it('shows what you have to do next in cyan', () => {
    expect(colored.stdout).toContain(`${BOLD}${CYAN}Next steps:`);
  });

  it('shows warnings in yellow (no remote here, so the change stays local)', () => {
    expect(colored.stderr).toContain(`${BOLD}${YELLOW}Warning:`);
  });
});
