// stayonlane request <lane> "<what>" [--details "<text>"]

import { parseArgs } from 'node:util';
import { deciders } from '../../core/inbox.js';
import { request } from '../../core/ops/inbox.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg } from '../args.js';
import { reportTeamChange, say, sayDone, warn } from '../output.js';

export const usage = `Usage: stayonlane request <lane> "<what you need>" [--details "<more>"]

"<what you need>" is a title of at most 80 characters; put the rest in --details.

Asks another lane for a change, instead of editing its files yourself (or
letting your AI do it). It goes in the team's inbox; the lane's owner or a
leader turns it into a task with "stayonlane inbox accept".`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: { details: { type: 'string' } },
      allowPositionals: true,
      strict: true,
    }),
  );
  const [lane, ...words] = positionals;
  const laneId = requireArg(lane, 'the lane to ask', usage);
  const title = requireArg(words.join(' ') || undefined, 'what you need, in quotes', usage);

  const repo = await openRepo(cwd);
  const result = await request(repo, {
    lane: laneId,
    title,
    ...(values.details !== undefined && { details: values.details }),
  });
  const { item, command, team } = result;
  sayDone(`Sent your request to lane ${laneId}: ${item.id}`);
  reportTeamChange(result.outcome, command);
  result.warnings.forEach((warning) => warn(warning));
  say(`Next: tell ${deciders(team, item, item.from)}, and work on something else meanwhile.`);
}
