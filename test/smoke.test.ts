// Runs the *built* CLI the way a user would (`node dist/cli/main.js ...`).
// This proves the entry point, the version guard and the dynamic import all
// work on this OS. `npm test` builds first (see "pretest" in package.json).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCli } from './helpers/sandbox.js';

const here = process.cwd();

describe('built CLI', () => {
  it('prints the version from package.json', async () => {
    const packageJson = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { version: string };

    const result = await runCli(here, '--version');

    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(packageJson.version);
  });

  it('prints help when run without a command', async () => {
    const result = await runCli(here);

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Usage: stayonlane <command>');
  });

  it('rejects an unknown command with a fix', async () => {
    const result = await runCli(here, 'toString');

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('Error: unknown command "toString".');
    expect(result.stderr).toContain('Fix: stayonlane --help');
  });
});
