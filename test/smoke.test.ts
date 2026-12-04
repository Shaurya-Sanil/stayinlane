// Runs the *built* CLI the way a user would (`node dist/cli/main.js ...`).
// This proves the entry point, the version guard and the dynamic import all
// work on this OS. `npm test` builds first (see "pretest" in package.json).

import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const CLI_PATH = fileURLToPath(new URL('../dist/cli/main.js', import.meta.url));

interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Runs the CLI and returns its exit code and output, whether it succeeded or not. */
async function runCli(...args: string[]): Promise<CliResult> {
  try {
    // execFile runs node directly, without a shell, so spaces in paths are safe on Windows.
    const { stdout, stderr } = await execFileAsync(process.execPath, [CLI_PATH, ...args]);
    return { code: 0, stdout, stderr };
  } catch (error) {
    // A non-zero exit rejects the promise; the error still carries the output.
    const failed = error as { code?: number; stdout?: string; stderr?: string };
    return { code: failed.code ?? -1, stdout: failed.stdout ?? '', stderr: failed.stderr ?? '' };
  }
}

describe('built CLI', () => {
  it('prints the version from package.json', async () => {
    const packageJson = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { version: string };

    const result = await runCli('--version');

    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(packageJson.version);
  });

  it('prints help when run without a command', async () => {
    const result = await runCli();

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Usage: stayinlane <command>');
  });

  it('explains that a planned command is not built yet', async () => {
    const result = await runCli('brief');

    expect(result.code).toBe(1);
    expect(result.stderr).toContain(
      'Error: "stayinlane brief" isn\'t built yet (planned for Phase 1).',
    );
    expect(result.stderr).toContain('Fix: ');
  });

  it('rejects an unknown command with a fix', async () => {
    const result = await runCli('toString');

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('Error: unknown command "toString".');
    expect(result.stderr).toContain('Fix: stayinlane --help');
  });
});
