// `status`: the board for people (docs/SPEC.md sections 6.1 and 14.1).
// Progress first, then tasks grouped by state, then who's doing what, with
// the age of the teammate data on top.

import { formatDuration, isQuiet, peopleOf, progressOf, type Person } from './activity.js';
import type { Board, BoardTask, TaskState } from './board.js';
import { fetchNote, formatAge } from './staleness.js';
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
/** The same for a person's list of lanes. */
const LANES_WIDTH = 24;

export function renderStatus({ team, board, now, all, style = plainStyle }: StatusInput): string {
  const command = team.config.settings.command;
  const done = board.tasks.filter((entry) => entry.state === 'done');
  const shown = board.tasks.filter((entry) => all || entry.state !== 'done');
  const format = rowFormatter(shown, (entry) => activityNote(entry, team, now, style));

  const lines = [
    `${style.heading(team.config.project)} (${fetchNote(board.fetchedAt, now, command)})`,
    progressLine(team, board),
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
  lines.push('', style.heading('People'), ...peopleLines(peopleOf(team, board, now), now, style));
  return lines.join('\n');
}

/** e.g. "Progress: 4 of 11 tasks done | api 2/4, web 1/5" */
function progressLine(team: Team, board: Board): string {
  const progress = progressOf(team, board);
  if (progress.total === 0) {
    return 'Progress: no tasks yet';
  }
  const lanes = progress.lanes.map((lane) => `${lane.lane} ${lane.done}/${lane.total}`).join(', ');
  const tasks = `task${progress.total === 1 ? '' : 's'}`;
  return `Progress: ${progress.done} of ${progress.total} ${tasks} done${lanes ? ` | ${lanes}` : ''}`;
}

/** For a task in progress: when its branch last got a commit, or that it's gone quiet. */
function activityNote(entry: BoardTask, team: Team, now: Date, style: TextStyle): string {
  if (entry.state !== 'in-progress' || entry.lastCommitAt === null) {
    return '';
  }
  if (isQuiet(entry, now, team.config.settings.quietAfterHours)) {
    return style.warning(
      `no commits for ${formatDuration(entry.lastCommitAt, now)}: ask if they're stuck`,
    );
  }
  return `last commit ${formatAge(entry.lastCommitAt, now)}`;
}

/** Lines up id, title, lane, owner and a note in columns. */
function rowFormatter(
  entries: BoardTask[],
  note: (entry: BoardTask) => string,
): (entry: BoardTask) => string {
  const titles = entries.map((entry) => clipText(entry.task.title, TITLE_WIDTH));
  const idWidth = widest(entries.map((entry) => entry.task.id));
  const titleWidth = widest(titles);
  const laneWidth = widest(entries.map((entry) => entry.task.lane));
  const ownerWidth = widest(entries.map((entry) => entry.task.owner ?? '-'));
  return (entry) =>
    [
      `  ${entry.task.id.padEnd(idWidth)}`,
      clipText(entry.task.title, TITLE_WIDTH).padEnd(titleWidth),
      entry.task.lane.padEnd(laneWidth),
      (entry.task.owner ?? '-').padEnd(ownerWidth),
      note(entry),
    ]
      .join('  ')
      .trimEnd();
}

/** One line per member: name, lanes, and what they're working on right now. */
function peopleLines(people: Person[], now: Date, style: TextStyle): string[] {
  const names = people.map((person) => `${person.name}${person.leader ? ' (leader)' : ''}`);
  const lanes = people.map((person) =>
    person.lanes.length > 0 ? clipText(person.lanes.join(', '), LANES_WIDTH) : '-',
  );
  const nameWidth = widest(names);
  const laneWidth = widest(lanes);
  return people.map((person, index) =>
    [
      `  ${(names[index] ?? '').padEnd(nameWidth)}`,
      (lanes[index] ?? '').padEnd(laneWidth),
      workingOn(person, now, style),
    ].join('  '),
  );
}

function workingOn(person: Person, now: Date, style: TextStyle): string {
  if (person.working.length === 0) {
    return person.todo > 0 ? `nothing in progress (${person.todo} to do)` : 'nothing in progress';
  }
  return person.working
    .map((item) => {
      if (item.state === 'in-review') {
        return `${item.id} in review`;
      }
      if (item.lastCommitAt === null) {
        return `${item.id} in progress`;
      }
      return item.quiet
        ? style.warning(
            `${item.id} in progress, no commits for ${formatDuration(item.lastCommitAt, now)}`,
          )
        : `${item.id} in progress, last commit ${formatAge(item.lastCommitAt, now)}`;
    })
    .join('; ');
}

function widest(values: string[]): number {
  return Math.max(0, ...values.map((value) => value.length));
}
