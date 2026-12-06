// stayonlane member add <id> --name "Name"

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { addMember } from '../../core/ops/leader.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg } from '../args.js';
import { reportTeamChange, sayDone, warn } from '../output.js';
import { ask, canAsk } from '../prompt.js';

export const usage = `Usage: stayonlane member add <id> --name "<name>" [--email <email>] [--github <user>] [--leader]

Adds a teammate (leaders only). <id> is short and lowercase, e.g. riya.
The email is optional: teammates link their own when they run "stayonlane join".`;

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
