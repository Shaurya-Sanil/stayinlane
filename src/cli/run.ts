// The real CLI. main.ts loads it only after the Node version check passes.
// Phase 0 skeleton: it only knows --help and --version. Every planned
// command prints a friendly "not built yet" error instead of crashing.

import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

/**
 * Commands from docs/SPEC.md section 6, mapped to the phase that builds them.
 * A Map (not a plain object) so names like "toString" can't match by accident.
 */
const PLANNED_COMMANDS = new Map<string, number>([
  ['init', 1],
  ['join', 1],
  ['member', 1],
  ['lane', 1],
  ['task', 1],
  ['assign', 1],
  ['start', 1],
  ['brief', 1],
  ['status', 1],
  ['sync', 1],
  ['done', 1],
  ['generate', 1],
  ['check', 2],
  ['hooks', 2],
  ['report', 2],
  ['request', 2],
  ['propose', 2],
  ['inbox', 2],
  ['site', 3],
  ['ui', 4],
]);

/** Reads our version from package.json, so there's only one place to change it. */
function readVersion(): string {
  // This file runs from dist/cli/ (built) or src/cli/ (tests).
  // Both are two folders below the project root, where package.json lives.
  const packageJsonUrl = new URL('../../package.json', import.meta.url);
  const packageJson = JSON.parse(readFileSync(packageJsonUrl, 'utf8')) as { version: string };
  return packageJson.version;
}

function helpText(version: string): string {
  return `stayinlane ${version} - lanes for teams that build with AI

Usage: stayinlane <command> [options]

This is the Phase 0 skeleton: no commands work yet. Planned:
  Phase 1  init, join, member add, lane add, task new, assign,
           start, brief, status, sync, done, generate
  Phase 2  check, hooks, report, request, propose, inbox
  Phase 3  site
  Phase 4  ui

Options:
  -h, --help     Show this help
  -v, --version  Show the version

Spec: docs/SPEC.md   Progress: docs/PLAN.md
`;
}

/** Prints an error in the standard two-line format (docs/SPEC.md section 7). */
function printError(problem: string, fix: string): void {
  process.stderr.write(`Error: ${problem}\nFix: ${fix}\n`);
}

/**
 * Runs the CLI with the user's arguments (without "node" and the script path).
 * Returns the exit code: 0 = OK, 1 = a problem we explained, 2 = bad usage.
 */
export function run(args: string[]): number {
  const { values, positionals } = parseArgs({
    args,
    options: {
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
    allowPositionals: true,
    // For now, ignore unknown flags instead of throwing. Real commands
    // will validate their own flags from Phase 1 on.
    strict: false,
  });

  if (values.version === true) {
    process.stdout.write(`${readVersion()}\n`);
    return 0;
  }

  const command = positionals[0];
  if (values.help === true || command === undefined) {
    process.stdout.write(helpText(readVersion()));
    return 0;
  }

  const phase = PLANNED_COMMANDS.get(command);
  if (phase !== undefined) {
    printError(
      `"stayinlane ${command}" isn't built yet (planned for Phase ${phase}).`,
      'see docs/PLAN.md for progress',
    );
    return 1;
  }

  printError(`unknown command "${command}".`, 'stayinlane --help');
  return 2;
}
