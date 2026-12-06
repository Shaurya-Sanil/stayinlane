// stayinlane status [--all] [--json]

import { parseArgs } from 'node:util';
import { loadView } from '../../core/ops/view.js';
import { openRepo } from '../../core/repo.js';
import { renderStatus } from '../../core/status.js';
import { parseOrExplain } from '../args.js';
import { say, warn } from '../output.js';
import { terminalStyle } from '../style.js';

export const usage = `Usage: stayinlane status [--all] [--json]

Shows the board: tasks to do, in progress and in review, with owners.
--all also lists done tasks. Read-only and offline; it says how old the
teammate data is (refresh it with "stayinlane sync").`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: { all: { type: 'boolean' }, json: { type: 'boolean' } },
      strict: true,
    }),
  );
  const view = await loadView(await openRepo(cwd));
  const { board, team } = view;

  if (values.json) {
    const tasks = board.tasks
      .filter((entry) => values.all || entry.state !== 'done')
      .map(({ task, state, branch }) => ({
        id: task.id,
        title: task.title,
        lane: task.lane,
        owner: task.owner ?? null,
        state,
        branch,
      }));
    say(
      JSON.stringify(
        {
          project: team.config.project,
          fetchedAt: board.fetchedAt?.toISOString() ?? null,
          tasks,
          done: board.tasks.filter((entry) => entry.state === 'done').length,
          warnings: board.warnings,
        },
        null,
        2,
      ),
    );
    return;
  }
  say(
    renderStatus({
      team,
      board,
      now: new Date(),
      all: values.all === true,
      style: terminalStyle(),
    }),
  );
  board.warnings.forEach((warning) => warn(warning));
}
