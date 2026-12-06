// stayinlane report [--md] [--member <id> | --me]

import { parseArgs } from 'node:util';
import { LanesError, UsageError } from '../../core/errors.js';
import { loadView, requireMe } from '../../core/ops/view.js';
import { openRepo } from '../../core/repo.js';
import { buildReport, renderPart, renderReport, renderReportMarkdown } from '../../core/report.js';
import { parseOrExplain } from '../args.js';
import { say } from '../output.js';
import { terminalStyle } from '../style.js';

export const usage = `Usage: stayinlane report [--md]
       stayinlane report --me [--md]
       stayinlane report --member <id> [--md]

Who built what, from git: each member's tasks, commits (in their own lanes,
shared files or other lanes) and lines, plus commits in someone else's lane
for that lane's owner to look at. It's evidence, not a ranking.
--me (or --member <id>) shows one person's part, for the demo: their lanes,
what they built with each task's goal, and the contracts other lanes use.
--md prints markdown, to paste into slides or a README. Read-only and offline:
run sync first for the latest.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        md: { type: 'boolean' },
        me: { type: 'boolean' },
        member: { type: 'string' },
      },
      strict: true,
    }),
  );
  if (values.me === true && values.member !== undefined) {
    throw new UsageError('use either --me or --member, not both.', 'stayinlane report --me');
  }

  const repo = await openRepo(cwd);
  const view = await loadView(repo);
  const { team, board } = view;
  const report = await buildReport(repo, team, board, view.inbox);
  const markdown = values.md === true;
  const now = new Date();

  let memberId: string | null = null;
  if (values.me === true) {
    memberId = requireMe(view).id;
  } else if (values.member !== undefined) {
    memberId = values.member;
    if (!team.members.some((member) => member.id === memberId)) {
      throw new LanesError(
        `there's no member "${memberId}" (members: ${team.members.map((m) => m.id).join(', ')}).`,
        `${team.config.settings.command} report --member <one of them>`,
      );
    }
  }

  if (memberId !== null) {
    say(
      renderPart({
        report,
        team,
        board,
        memberId,
        markdown,
        ...(!markdown && { style: terminalStyle() }),
      }),
    );
    return;
  }
  say(
    markdown
      ? renderReportMarkdown(report, team, now)
      : renderReport(report, team, now, terminalStyle()),
  );
}
