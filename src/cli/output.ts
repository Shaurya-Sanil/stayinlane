// Everything the CLI prints goes through here, so the format stays the same
// everywhere: plain ASCII, errors as "Error:" + "Fix:" (docs/SPEC.md section 7).

import { LanesError, UsageError } from '../core/errors.js';
import type { TeamChangeOutcome } from '../core/team-commit.js';

export function say(line = ''): void {
  process.stdout.write(`${line}\n`);
}

export function warn(message: string, fix?: string): void {
  process.stderr.write(`Warning: ${message}\n${fix ? `Fix: ${fix}\n` : ''}`);
}

/** Prints any error and returns the exit code to use. */
export function reportError(error: unknown): number {
  if (error instanceof LanesError) {
    process.stderr.write(`Error: ${error.message}\nFix: ${error.fix}\n`);
    if (process.env.STAYINLANE_DEBUG && error.stack) {
      process.stderr.write(`${error.stack}\n`);
    }
    return error instanceof UsageError ? 2 : 1;
  }
  // A bug on our side. Say so honestly, and show details only when asked.
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(
    `Error: something unexpected went wrong: ${message}\n` +
      'Fix: run it again with STAYINLANE_DEBUG=1 set, and report the output as a bug\n',
  );
  if (process.env.STAYINLANE_DEBUG && error instanceof Error && error.stack) {
    process.stderr.write(`${error.stack}\n`);
  }
  return 1;
}

/** Tells the user where a team change ended up (docs/SPEC.md section 5.2). */
export function reportTeamChange(outcome: TeamChangeOutcome, command: string): void {
  switch (outcome.kind) {
    case 'pushed':
      say('Shared with the team (pushed to main).');
      break;
    case 'saved-locally':
      warn(
        `saved on this computer only: ${outcome.reason}.`,
        outcome.reason === 'no remote'
          ? `git remote add origin <your GitHub repo URL>, then: ${command} sync`
          : `${command} sync   (shares it once the remote is reachable)`,
      );
      break;
    case 'pull-request':
      say(`Main is protected, so this change is on branch ${outcome.branch}.`);
      say(
        outcome.url
          ? `Open a pull request to share it: ${outcome.url}`
          : `Open a pull request from ${outcome.branch} into main to share it.`,
      );
      break;
    case 'no-change':
      say('Nothing to change: it was already like that.');
      break;
  }
}
