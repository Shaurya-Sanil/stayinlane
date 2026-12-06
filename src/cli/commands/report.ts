// stayonlane report [--md] [--member <id> | --me | --hand-in] [--out <file>]

import path from 'node:path';
import { parseArgs } from 'node:util';
import { LanesError, UsageError } from '../../core/errors.js';
import { handIn, renderHandIn } from '../../core/hand-in.js';
import { loadView, requireMe } from '../../core/ops/view.js';
import { openRepo, type Repo } from '../../core/repo.js';
import { writeReportFile } from '../../core/report-file.js';
import { buildReport, renderPart, renderReport, renderReportMarkdown } from '../../core/report.js';
import { loadSnapshot } from '../../core/snapshot.js';
import { parseOrExplain } from '../args.js';
import { say } from '../output.js';
import { terminalStyle } from '../style.js';

export const usage = `Usage: stayonlane report [--md] [--out <file>]
       stayonlane report --me [--md] [--out <file>]
       stayonlane report --member <id> [--md] [--out <file>]
       stayonlane report --hand-in [--out <file>]

Who built what, from git: each member's tasks, commits (in their own lanes,
shared files or other lanes) and lines, plus commits in someone else's lane
for that lane's owner to look at. It's evidence, not a ranking.
--me (or --member <id>) shows one person's part, for the demo: their lanes,
what they built with each task's goal, and the contracts other lanes use.
--hand-in makes the report to hand in at the end: what you built, who owned
which part, how the parts fit together, each person's work with dates, and a
timeline. Facts only, in markdown.
--md prints markdown, to paste into slides or a README.
--out <file> saves the markdown to a file (UTF-8) instead of printing it.
Running it again replaces a file it made; it never replaces any other file.
Read-only and offline: run sync first for the latest.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        md: { type: 'boolean' },
        me: { type: 'boolean' },
        member: { type: 'string' },
        'hand-in': { type: 'boolean' },
        out: { type: 'string' },
      },
      strict: true,
    }),
  );
  const chosen = [values.me === true, values.member !== undefined, values['hand-in'] === true];
  if (chosen.filter(Boolean).length > 1) {
    throw new UsageError(
      'use only one of --me, --member and --hand-in.',
      'stayonlane report --hand-in',
    );
  }

  const repo = await openRepo(cwd);
  // A file is always markdown: the colored terminal version is for screens.
  const markdown = values.md === true || values.out !== undefined;
  const text =
    values['hand-in'] === true
      ? await handInText(repo)
      : await reportText(repo, values.me === true, values.member, markdown);

  if (values.out === undefined) {
    say(text);
    return;
  }
  await writeReportFile(path.resolve(cwd, values.out), text, values.out);
  say(`Saved to ${values.out} (UTF-8).`);
}

/** The hand-in report. It reads the snapshot the public site shows: no emails in it. */
async function handInText(repo: Repo): Promise<string> {
  const snapshot = await loadSnapshot(repo, 'site');
  return renderHandIn(handIn(snapshot), snapshot.command);
}

/** Who built what, or one person's part. */
async function reportText(
  repo: Repo,
  me: boolean,
  member: string | undefined,
  markdown: boolean,
): Promise<string> {
  const view = await loadView(repo);
  const { team, board } = view;
  const report = await buildReport(repo, team, board, view.inbox);

  let memberId: string | null = null;
  if (me) {
    memberId = requireMe(view).id;
  } else if (member !== undefined) {
    memberId = member;
    if (!team.members.some((candidate) => candidate.id === memberId)) {
      throw new LanesError(
        `there's no member "${memberId}" (members: ${team.members.map((m) => m.id).join(', ')}).`,
        `${team.config.settings.command} report --member <one of them>`,
      );
    }
  }

  if (memberId !== null) {
    return renderPart({
      report,
      team,
      board,
      memberId,
      markdown,
      ...(!markdown && { style: terminalStyle() }),
    });
  }
  const now = new Date();
  return markdown
    ? renderReportMarkdown(report, team, now)
    : renderReport(report, team, now, terminalStyle());
}
