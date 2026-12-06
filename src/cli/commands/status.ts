// stayonlane status [--all] [--json]

import { parseArgs } from 'node:util';
import { isQuiet, peopleOf, progressOf } from '../../core/activity.js';
import { loadView } from '../../core/ops/view.js';
import { openRepo } from '../../core/repo.js';
import { renderStatus } from '../../core/status.js';
import { parseOrExplain } from '../args.js';
import { say, sayJson, warn } from '../output.js';
import { terminalStyle } from '../style.js';

export const usage = `Usage: stayonlane status [--all] [--json]

Shows the board: progress, tasks to do, in progress and in review, with
owners, and what each person is working on. A task in progress with no
commit for a while (settings.quietAfter, 3 days unless changed) is marked,
so you can ask if they're stuck. --all also lists done tasks. Read-only and
offline; it says how old the teammate data is (refresh: "stayonlane sync").`;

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
    const now = new Date();
    const quietAfter = team.config.settings.quietAfterHours;
    const tasks = board.tasks
      .filter((entry) => values.all || entry.state !== 'done')
      .map((entry) => ({
        id: entry.task.id,
        title: entry.task.title,
        lane: entry.task.lane,
        owner: entry.task.owner ?? null,
        state: entry.state,
        branch: entry.branch,
        lastCommitAt: entry.lastCommitAt?.toISOString() ?? null,
        quiet: isQuiet(entry, now, quietAfter),
      }));
    const people = peopleOf(team, board, now).map((person) => ({
      ...person,
      working: person.working.map((item) => ({
        ...item,
        lastCommitAt: item.lastCommitAt?.toISOString() ?? null,
      })),
    }));
    sayJson({
      project: team.config.project,
      fetchedAt: board.fetchedAt?.toISOString() ?? null,
      progress: progressOf(team, board),
      tasks,
      done: board.tasks.filter((entry) => entry.state === 'done').length,
      people,
      warnings: board.warnings,
    });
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
