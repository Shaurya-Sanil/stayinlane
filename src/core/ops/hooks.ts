// The commit hook (docs/SPEC.md section 14.3): a tiny `commit-msg` script in
// git's own hooks folder that runs `check --commit` before each commit, so
// a commit into someone else's lane gets a warning (or, with strict: true,
// is refused) while it's still easy to undo.
//
// Two promises it keeps:
// - It never touches a hook it didn't write: people may have their own.
// - It never blocks a commit by accident. If node or stayonlane is missing,
//   or anything else goes wrong, the commit goes ahead. Only `check --commit`
//   exiting with 3 (a strict lane violation) refuses it.

import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gitValue } from '../git.js';
import { COMMIT_BLOCKED_EXIT } from '../commit-check.js';
import { OLD_NAME } from '../legacy.js';
import type { Repo } from '../repo.js';

/** The line that marks a hook as ours. */
const HOOK_MARK = '# stayonlane:hook';
/** Our hook from before the rename: still ours, so install replaces it. */
const OLD_HOOK_MARK = `# ${OLD_NAME}:hook`;
const HOOK_NAME = 'commit-msg';

export type HookState =
  | { kind: 'missing' }
  /** Ours; `cli` is the stayonlane it runs (null if the line is unreadable). */
  | { kind: 'ours'; cli: string | null }
  /** Someone else's hook: never changed. */
  | { kind: 'foreign' };

export interface HookInfo {
  /** Absolute path of the hook file. */
  file: string;
  state: HookState;
}

/** The hook script. `cli` is the absolute path of stayonlane's main.js. */
export function hookScript(cli: string, command: string): string {
  return [
    '#!/bin/sh',
    `${HOOK_MARK} (generated; remove it with: ${command} hooks uninstall)`,
    '# It never blocks a commit because stayonlane or node is missing.',
    `cli=${shellQuote(toPosix(cli))}`,
    'command -v node >/dev/null 2>&1 || exit 0',
    '[ -f "$cli" ] || exit 0',
    'node "$cli" check --commit "$1"',
    `[ $? -eq ${COMMIT_BLOCKED_EXIT} ] && exit 1`,
    'exit 0',
    '',
  ].join('\n');
}

/** Where git looks for hooks in this repo (respects core.hooksPath and worktrees). */
async function hooksDir(repo: Repo): Promise<string> {
  const dir = await gitValue(repo.root, [
    'rev-parse',
    '--path-format=absolute',
    '--git-path',
    'hooks',
  ]);
  return path.resolve(dir);
}

export async function readHook(repo: Repo): Promise<HookInfo> {
  const file = path.join(await hooksDir(repo), HOOK_NAME);
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    return { file, state: { kind: 'missing' } };
  }
  if (!text.includes(HOOK_MARK) && !text.includes(OLD_HOOK_MARK)) {
    return { file, state: { kind: 'foreign' } };
  }
  const line = text.split('\n').find((candidate) => candidate.startsWith('cli='));
  return { file, state: { kind: 'ours', cli: line ? shellUnquote(line.slice(4)) : null } };
}

export type InstallResult = 'installed' | 'updated' | 'unchanged' | 'foreign';

/** Writes our hook, unless the repo already has someone else's. */
export async function installHook(
  repo: Repo,
  cli: string,
  command: string,
): Promise<{ file: string; result: InstallResult }> {
  const { file, state } = await readHook(repo);
  if (state.kind === 'foreign') {
    return { file, result: 'foreign' };
  }
  const script = hookScript(cli, command);
  if (state.kind === 'ours' && (await readFile(file, 'utf8')) === script) {
    return { file, result: 'unchanged' };
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, script);
  // Git only runs executable hooks (on Windows it runs them anyway).
  await chmod(file, 0o755);
  return { file, result: state.kind === 'missing' ? 'installed' : 'updated' };
}

/** Removes our hook. Someone else's is left alone. */
export async function uninstallHook(
  repo: Repo,
): Promise<{ file: string; result: HookState['kind'] }> {
  const { file, state } = await readHook(repo);
  if (state.kind === 'ours') {
    await rm(file, { force: true });
  }
  return { file, result: state.kind };
}

/**
 * The hook runs the stayonlane that installed it. If that copy has gone
 * (reinstalled, npx cache cleared), point the hook at this one. A copy that
 * still exists is left alone, so two installs don't keep swapping it.
 */
export async function repointHook(repo: Repo, cli: string, command: string): Promise<boolean> {
  const { state } = await readHook(repo);
  if (state.kind !== 'ours' || (state.cli !== null && (await fileExists(state.cli)))) {
    return false;
  }
  await installHook(repo, cli, command);
  return true;
}

/** The line people add to their own hook to get the lane check too. */
export function hookLine(cli: string): string {
  return `node ${shellQuote(toPosix(cli))} check --commit "$1" || true`;
}

async function fileExists(file: string): Promise<boolean> {
  try {
    await readFile(file);
    return true;
  } catch {
    return false;
  }
}

/** Git's sh on Windows understands "C:/Users/..." but not backslashes. */
function toPosix(file: string): string {
  return file.split(path.sep).join('/');
}

/** Single quotes keep spaces and $ literal; a ' inside becomes '\''. */
function shellQuote(text: string): string {
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

function shellUnquote(text: string): string {
  return text.trim().replace(/^'/, '').replace(/'$/, '').replace(/'\\''/g, "'");
}
