// stayonlane task new "<title>" --lane <lane> [--owner <member>]

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { newTask } from '../../core/ops/leader.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg, splitList } from '../args.js';
import { reportTeamChange, say, sayDone, warn } from '../output.js';

export const usage = `Usage: stayonlane task new "<title>" --lane <lane> [--owner <member>] [--goal "<one sentence>"]
                           [--depends T-001,T-002] [--contracts <name>,<name>]

Adds a task (leaders only). Without --owner it's open for anyone in the lane
to claim with "stayonlane start".`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        lane: { type: 'string' },
        owner: { type: 'string' },
        goal: { type: 'string' },
        depends: { type: 'string' },
        contracts: { type: 'string' },
      },
      allowPositionals: true,
      strict: true,
    }),
  );
  const [subcommand, title] = positionals;
  if (subcommand !== 'new') {
    throw new UsageError(
      `unknown subcommand "task ${subcommand ?? ''}".`,
      usage.split('\n')[0] ?? usage,
    );
  }

  const repo = await openRepo(cwd);
  const result = await newTask(repo, {
    title: requireArg(title, 'the task title', usage),
    lane: requireArg(values.lane, '--lane <lane>', usage),
    dependsOn: splitList(values.depends),
    contracts: splitList(values.contracts),
    ...(values.owner !== undefined && { owner: values.owner }),
    ...(values.goal !== undefined && { goal: values.goal }),
  });

  sayDone(`Created ${result.id}: ${result.file}`);
  reportTeamChange(result.outcome, 'npx stayonlane');
  if (values.goal === undefined) {
    say('Tip: describe the goal with --goal next time, or edit the file and commit it.');
  }
  result.warnings.forEach((warning) => warn(warning));
}
