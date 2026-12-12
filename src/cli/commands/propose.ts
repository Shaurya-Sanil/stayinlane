// stayonlane propose "<idea>" [--lane <lane>] [--details "<text>"]

import { parseArgs } from 'node:util';
import { canAccept, deciders } from '../../core/inbox.js';
import { propose } from '../../core/ops/inbox.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg } from '../args.js';
import { reportTeamChange, say, sayDone, warn } from '../output.js';

export const usage = `Usage: stayonlane propose "<idea>" [--lane <lane>] [--details "<more>"]

"<idea>" is a title of at most 80 characters; put the rest in --details.

Puts your idea in the team's inbox (anyone can). A leader, or the owner of
its lane, turns it into a task with "stayonlane inbox accept", and the task
remembers it was your idea. --lane defaults to your lane if you have one.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: { lane: { type: 'string' }, details: { type: 'string' } },
      allowPositionals: true,
      strict: true,
    }),
  );
  // Without quotes, the idea arrives as several words: join them back.
  const title = requireArg(positionals.join(' ') || undefined, 'the idea, in quotes', usage);

  const repo = await openRepo(cwd);
  const result = await propose(repo, {
    title,
    ...(values.lane !== undefined && { lane: values.lane }),
    ...(values.details !== undefined && { details: values.details }),
  });
  const { item, command, team } = result;
  sayDone(
    `Added your idea to the inbox: ${item.id}${item.lane !== undefined ? ` (lane ${item.lane})` : ''}`,
  );
  reportTeamChange(result.outcome, command);
  result.warnings.forEach((warning) => warn(warning));
  const me = team.members.find((member) => member.id === item.from);
  if (me !== undefined && canAccept(team, me, item)) {
    // Your own lane: no need to wait for anyone.
    say(`Next: ${command} inbox accept ${item.id}   (it becomes your task)`);
  } else {
    say(`Next: tell ${deciders(team, item, item.from)}, so they look at it: ${command} inbox`);
  }
}
