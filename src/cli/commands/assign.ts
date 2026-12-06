// stayonlane assign <task> <member>

import { parseArgs } from 'node:util';
import { assignTask } from '../../core/ops/leader.js';
import { openRepo } from '../../core/repo.js';
import { normalizeTaskId } from '../../core/tasks.js';
import { parseOrExplain, requireArg } from '../args.js';
import { reportTeamChange, sayDone, warn } from '../output.js';

export const usage = `Usage: stayonlane assign <task id> <member id> [--force]

Gives a task to a member (leaders only). Refuses if someone else already
started it, unless you add --force.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: { force: { type: 'boolean' } },
      allowPositionals: true,
      strict: true,
    }),
  );
  const typed = requireArg(positionals[0], 'the task id (e.g. T-012)', usage);
  // "12" and "t-12" mean T-012; anything else goes through as typed, and gets "no such task".
  const taskId = normalizeTaskId(typed) ?? typed;
  const memberId = requireArg(positionals[1], 'the member id', usage);

  const repo = await openRepo(cwd);
  const result = await assignTask(repo, { taskId, memberId, force: values.force === true });

  sayDone(`Assigned ${taskId} to ${memberId}.`);
  reportTeamChange(result.outcome, 'npx stayonlane');
  result.warnings.forEach((warning) => warn(warning));
}
