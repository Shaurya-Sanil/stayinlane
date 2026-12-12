// stayonlane member add <id> --name "Name" | member remove <id>

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { addMember, removeMember } from '../../core/ops/leader.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg } from '../args.js';
import { reportTeamChange, say, sayDone, warn } from '../output.js';
import { ask, canAsk } from '../prompt.js';

export const usage = `Usage: stayonlane member add <id> --name "<name>" [--email <email>] [--github <user>] [--leader]
       stayonlane member remove <id>

add: adds a teammate (leaders only). <id> is short and lowercase, e.g. riya.
The email is optional: teammates link their own when they run "stayonlane join".

remove: takes someone off the team (leaders only), e.g. when they drop out.
Their to-do tasks stay, with no owner, and their commits still count in the
report. It refuses while they have a task in progress or are a lane's only
owner, and says how to fix that.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        name: { type: 'string' },
        email: { type: 'string' },
        github: { type: 'string' },
        leader: { type: 'boolean' },
      },
      allowPositionals: true,
      strict: true,
    }),
  );
  const [subcommand, id] = positionals;
  if (subcommand === 'remove') {
    await remove(requireArg(id, 'the member id', usage), cwd);
    return;
  }
  if (subcommand !== 'add') {
    throw new UsageError(
      `unknown subcommand "member ${subcommand ?? ''}".`,
      usage.split('\n')[0] ?? usage,
    );
  }
  const memberId = requireArg(id, 'the member id', usage);
  const name = values.name ?? (canAsk() ? await ask('Their name') : undefined);

  const repo = await openRepo(cwd);
  const result = await addMember(repo, {
    id: memberId,
    name: requireArg(name, '--name "<their name>"', usage),
    leader: values.leader === true,
    ...(values.email !== undefined && { email: values.email }),
    ...(values.github !== undefined && { github: values.github }),
  });

  sayDone(`Added ${memberId}.`);
  reportTeamChange(result.outcome, 'npx stayonlane');
  result.warnings.forEach((warning) => warn(warning));
}

async function remove(memberId: string, cwd: string): Promise<void> {
  const result = await removeMember(await openRepo(cwd), memberId);
  sayDone(`Removed ${memberId} from the team.`);
  if (result.unassigned.length > 0) {
    say(`Their to-do tasks now have no owner: ${result.unassigned.join(', ')}.`);
  }
  reportTeamChange(result.outcome, 'npx stayonlane');
}
