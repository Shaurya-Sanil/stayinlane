// `status`: the board for people (docs/SPEC.md section 6.1). Tasks grouped
// by state, with the age of the teammate data on top.

import type { Board, BoardTask, TaskState } from './board.js';
import { fetchNote } from './staleness.js';
import type { Team } from './team.js';
import { clipText, plainStyle, type TextStyle } from './text.js';

export interface StatusInput {
  team: Team;
  board: Board;
  now: Date;
  /** Also list done tasks (otherwise only their count). */
  all: boolean;
  /** Markup for headings; plain unless the CLI is writing to a terminal. */
  style?: TextStyle;
}

const GROUPS: { state: TaskState; heading: string }[] = [
  { state: 'todo', heading: 'To do' },
  { state: 'in-progress', heading: 'In progress' },
  { state: 'in-review', heading: 'In review' },
];

/** Long titles are cut so the columns stay readable. */
const TITLE_WIDTH = 40;

export function renderStatus({ team, board, now, all, style = plainStyle }: StatusInput): string {
  const command = team.config.settings.command;
  const done = board.tasks.filter((entry) => entry.state === 'done');
  const shown = board.tasks.filter((entry) => all || entry.state !== 'done');
  const format = rowFormatter(shown);

  const lines = [
    `${style.heading(team.config.project)} (${fetchNote(board.fetchedAt, now, command)})`,
    '',
  ];
  for (const { state, heading } of GROUPS) {
    const entries = board.tasks.filter((entry) => entry.state === state);
    if (entries.length === 0) {
      lines.push(style.dim(`${heading}: none`));
      continue;
    }
    lines.push(style.heading(`${heading} (${entries.length})`), ...entries.map(format));
  }
  const count = `${done.length} task${done.length === 1 ? '' : 's'}`;
  if (all && done.length > 0) {
    lines.push(style.heading(`Done (${done.length})`), ...done.map(format));
  } else {
    lines.push(
      style.dim(done.length > 0 ? `Done: ${count} (add --all to list them)` : 'Done: none yet'),
    );
  }
  return lines.join('\n');
}

/** Lines up id, title, lane and owner in columns. */
function rowFormatter(entries: BoardTask[]): (entry: BoardTask) => string {
  const width = (values: string[]) => Math.max(0, ...values.map((value) => value.length));
  const titles = entries.map((entry) => clipText(entry.task.title, TITLE_WIDTH));
  const idWidth = width(entries.map((entry) => entry.task.id));
  const titleWidth = width(titles);
  const laneWidth = width(entries.map((entry) => entry.task.lane));
  return (entry) =>
    [
      `  ${entry.task.id.padEnd(idWidth)}`,
      clipText(entry.task.title, TITLE_WIDTH).padEnd(titleWidth),
      entry.task.lane.padEnd(laneWidth),
      entry.task.owner ?? '-',
    ]
      .join('  ')
      .trimEnd();
}
