// stayonlane lane add <id> --paths "src/x/**" --owner <member>

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { addLane } from '../../core/ops/leader.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg, splitList } from '../args.js';
import { reportTeamChange, sayDone, warn } from '../output.js';

export const usage = `Usage: stayonlane lane add <id> --paths "<glob>,<glob>" --owner <member>[,<member>]
                           [--notes "<short rules for this lane>"] [--rules <Section>,<Section>]
                           [--home <folder>]

Adds a lane (leaders only): a part of the codebase that one or more members own.
  --paths  which files belong to the lane, e.g. "src/auth/**,server/auth/**"
  --notes  a sentence or two for AIs working in this lane (goes into its AGENTS.md)
  --rules  RULES.md sections that apply to this lane, e.g. Frontend,Naming`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        paths: { type: 'string' },
        owner: { type: 'string' },
        notes: { type: 'string' },
        rules: { type: 'string' },
        home: { type: 'string' },
      },
      allowPositionals: true,
      strict: true,
    }),
  );
  const [subcommand, id] = positionals;
  if (subcommand !== 'add') {
    throw new UsageError(
      `unknown subcommand "lane ${subcommand ?? ''}".`,
      usage.split('\n')[0] ?? usage,
    );
  }
  const laneId = requireArg(id, 'the lane id', usage);

  const repo = await openRepo(cwd);
  const result = await addLane(repo, {
    id: laneId,
    paths: splitList(values.paths),
    owners: splitList(values.owner),
    rules: splitList(values.rules),
    ...(values.notes !== undefined && { notes: values.notes }),
    ...(values.home !== undefined && { home: values.home }),
  });

  sayDone(`Added lane ${laneId}.`);
  reportTeamChange(result.outcome, 'npx stayonlane');
  result.warnings.forEach((warning) => warn(warning));
}
