// Helpers for tests that need real git repos. Every repo lives in a fresh
// temporary folder whose name contains a space, to catch quoting bugs.

import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const CLI_PATH = fileURLToPath(new URL('../../dist/cli/main.js', import.meta.url));

/** A new empty temp folder. Remember to pass it to removeDir when done. */
export async function makeTempDir(): Promise<string> {
  // realpath turns Windows short names (C:\Users\RUNNER~1 on CI) into the
  // long ones git reports, so paths in tests compare equal.
  return realpath(await mkdtemp(path.join(os.tmpdir(), 'sil test-')));
}

/** Deletes a temp folder, retrying because Windows sometimes holds files open briefly. */
export async function removeDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

/** Runs git and returns trimmed stdout. Throws with git's message if it fails. */
export async function gitIn(cwd: string, ...args: string[]): Promise<string> {
  try {
    const { stdout } = await execFileAsync('git', args, { cwd });
    return stdout.trim();
  } catch (error) {
    const failed = error as { stderr?: string; message: string };
    throw new Error(`git ${args.join(' ')} failed in ${cwd}: ${failed.stderr ?? failed.message}`, {
      cause: error,
    });
  }
}

export interface Person {
  name: string;
  email: string;
}

/** Sets who commits in this repo (tests have no global git config). */
export async function setIdentity(dir: string, person: Person): Promise<void> {
  await gitIn(dir, 'config', 'user.name', person.name);
  await gitIn(dir, 'config', 'user.email', person.email);
}

/** Creates a normal repo on branch main, optionally with one first commit. */
export async function makeRepo(
  dir: string,
  person: Person,
  options: { firstCommit?: boolean } = {},
): Promise<string> {
  await mkdir(dir, { recursive: true });
  await gitIn(dir, 'init', '-q', '-b', 'main');
  await setIdentity(dir, person);
  if (options.firstCommit) {
    await writeFile(path.join(dir, 'README.md'), '# Demo\n');
    await gitIn(dir, 'add', 'README.md');
    await gitIn(dir, 'commit', '-q', '-m', 'first commit');
  }
  return dir;
}

/** Writes a file inside a repo, creating folders as needed. `file` uses "/" separators. */
export async function writeRepoFile(repoDir: string, file: string, content: string): Promise<void> {
  const fullPath = path.join(repoDir, ...file.split('/'));
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, content);
}

export interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Runs the built CLI in `cwd` and returns its exit code and output, success or not. */
export async function runCli(cwd: string, ...args: string[]): Promise<CliResult> {
  return runCliWithEnv(cwd, {}, ...args);
}

/** runCli, with extra environment variables (e.g. FORCE_COLOR) for this one run. */
export async function runCliWithEnv(
  cwd: string,
  env: Record<string, string>,
  ...args: string[]
): Promise<CliResult> {
  try {
    // execFile runs node directly, without a shell, so spaces in paths are safe on Windows.
    const { stdout, stderr } = await execFileAsync(process.execPath, [CLI_PATH, ...args], {
      cwd,
      env: { ...process.env, ...env },
    });
    return { code: 0, stdout, stderr };
  } catch (error) {
    // A non-zero exit rejects the promise; the error still carries the output.
    const failed = error as { code?: number; stdout?: string; stderr?: string };
    return { code: failed.code ?? -1, stdout: failed.stdout ?? '', stderr: failed.stderr ?? '' };
  }
}
