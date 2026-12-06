// stayinlane check [--commit <message file>]

import { parseArgs } from 'node:util';
import { checkCommit, COMMIT_BLOCKED_EXIT } from '../../core/commit-check.js';
import { LanesError } from '../../core/errors.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain } from '../args.js';
import { problem, say, warn } from '../output.js';
import { dim } from '../style.js';

export const usage = `Usage: stayinlane check
       stayinlane check --commit <message file>   (what the commit hook runs)

Looks for problems: .team/ files that don't follow the format, two tasks with
one id, generated files out of date, files over their token budget, lanes that
overlap, and, on a task branch, files you changed in someone else's lane.
Read-only and offline. Exits 1 only when there's an error (with strict: true,
lane problems and budgets count as errors).`;

export async function run(args: string[], cwd: string): Promise<number> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({ args, options: { commit: { type: 'string' } }, strict: true }),
  );
  if (values.commit !== undefined) {
    return checkThisCommit(cwd, values.commit);
  }

  // Loaded only here: the commit hook path above stays small and quick.
  const { checkTeam } = await import('../../core/check.js');
  const result = await checkTeam(await openRepo(cwd));
  say(`Checked ${result.scope}.`);
  result.errors.forEach((error) => problem(error.message, error.fix));
  result.warnings.forEach((warning) => warn(warning.message, warning.fix));
  result.notes.forEach((note) => say(dim(`Note: ${note}`)));
  if (result.errors.length > 0) {
    return 1;
  }
  const count = result.warnings.length;
  say(
    count === 0
      ? 'OK: no problems.'
      : `OK: no errors (${count} warning${count === 1 ? '' : 's'} above).`,
  );
  return 0;
}

/**
 * The commit hook. Git runs it from the top of the working tree. It must
 * never block a commit by accident: only a strict lane violation does.
 */
async function checkThisCommit(cwd: string, messageFile: string): Promise<number> {
  try {
    const result = await checkCommit(cwd, messageFile);
    result.warnings.forEach((warning) => warn(warning.message, warning.fix));
    if (result.blocked !== null) {
      problem(result.blocked.message, result.blocked.fix);
      return COMMIT_BLOCKED_EXIT;
    }
    return 0;
  } catch (error) {
    const known = error instanceof LanesError;
    warn(
      `couldn't check this commit against the lanes: ${known ? error.message : String(error)}`,
      known ? error.fix : null,
    );
    return 0;
  }
}
