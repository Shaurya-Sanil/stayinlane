// The Lanes page's logic, kept apart from React so it can be tested without
// a browser (test/web-lanes.test.ts): one record per lane with what's done,
// what's happening now, what's next and what needs a look. The page draws
// each record as a line (tasks as stations) or as a tile. No DOM here.

import type {
  OutOfLaneCommit,
  Snapshot,
  SnapshotInboxItem,
  SnapshotMember,
  SnapshotTask,
  TaskState,
} from '../../core/snapshot-types.js';
import { formatAge, formatDuration } from '../../core/staleness.js';
import { count, countByState, laneColor } from './board-view.js';

/**
 * How many days a change in someone else's lane stays flagged on the Lanes
 * page. The report keeps every one; the page shows what still needs a look,
 * so a warning from weeks ago doesn't sit there forever.
 */
export const RECENT_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;

/** Was this commit made in the last RECENT_DAYS days? */
export function isRecent(at: string, now: Date): boolean {
  const time = new Date(at).getTime();
  return Number.isFinite(time) && now.getTime() - time <= RECENT_DAYS * DAY;
}

/** How many tasks still to do a lane shows before "+N more": keeps a line from crowding. */
export const NEXT_SHOWN = 3;

/** A contract seen from one lane: its name and the lanes on the other end. */
export interface LaneContract {
  name: string;
  lanes: string[];
}

export interface LaneRow {
  id: string;
  /** The lane's short label for its round bullet, unique on the team: "W", or "AP" next to "AU". */
  bullet: string;
  /** Which lane color it gets (styles.css .lane-0 to .lane-7). */
  color: number;
  owners: string[];
  paths: string[];
  notes: string | null;
  /** You own this lane. */
  mine: boolean;
  counts: Record<TaskState, number>;
  total: number;
  /** Where people are now: in review, then in progress, each in plan order. */
  current: SnapshotTask[];
  /** The first tasks still to do, in plan order. */
  next: SnapshotTask[];
  /** Tasks to do beyond `next`. */
  moreToDo: number;
  /** Recent changes here by people who don't own the lane, newest first (from the report). */
  crossings: OutOfLaneCommit[];
  /** Contracts this lane provides, with the lanes that use them. */
  gives: LaneContract[];
  /** Contracts this lane uses, with the lane that provides each. */
  uses: LaneContract[];
  /** Ideas and requests waiting in the inbox for this lane. */
  requests: SnapshotInboxItem[];
}

/**
 * A contract drawn on the map as an interchange: an upright capsule at the
 * end of the lines, joining the lanes that give and use it.
 */
export interface Interchange {
  name: string;
  /** Its column at the end of the lines: 0 is the first. */
  slot: number;
  /** The first and last lane rows it joins (indexes into `lanes`). */
  from: number;
  to: number;
  /** The rows it stops at: the lane that gives it and the lanes that use it. */
  stops: number[];
}

/**
 * How an interchange meets one lane's row: it starts there (top), ends there
 * (bottom), stops there in between (stop), passes by without stopping (pass),
 * or isn't there at all (null).
 */
export type InterchangePart = 'top' | 'bottom' | 'stop' | 'pass' | null;

export interface LanesView {
  lanes: LaneRow[];
  /** Contracts that join two or more lanes on the team, drawn as interchanges. */
  interchanges: Interchange[];
  /** Tasks whose lane isn't on the team (anymore): shown apart, never lost. */
  strays: SnapshotTask[];
  /** Files every lane may touch. */
  shared: string[];
  /** Members who own no lane, often the leader. */
  withoutLane: SnapshotMember[];
}

export function lanesView(snapshot: Snapshot, now = new Date()): LanesView {
  const bullets = bulletLabels(snapshot.lanes.map((lane) => lane.id));
  const laneIds = new Set(snapshot.lanes.map((lane) => lane.id));
  return {
    interchanges: interchanges(snapshot),
    lanes: snapshot.lanes.map((lane) => {
      const tasks = snapshot.tasks.filter((task) => task.lane === lane.id);
      const todo = tasks.filter((task) => task.state === 'todo');
      return {
        id: lane.id,
        bullet: bullets.get(lane.id) ?? '?',
        color: laneColor(snapshot, lane.id),
        owners: lane.owners,
        paths: lane.paths,
        notes: lane.notes,
        mine: snapshot.me !== null && lane.owners.includes(snapshot.me.id),
        counts: countByState(tasks),
        total: tasks.length,
        current: [
          ...tasks.filter((task) => task.state === 'in-review'),
          ...tasks.filter((task) => task.state === 'in-progress'),
        ],
        next: todo.slice(0, NEXT_SHOWN),
        moreToDo: Math.max(0, todo.length - NEXT_SHOWN),
        crossings: (snapshot.report?.outOfLane ?? []).filter(
          (commit) => commit.lane === lane.id && isRecent(commit.at, now),
        ),
        gives: snapshot.contracts
          .filter((contract) => contract.provider === lane.id)
          .map((contract) => ({
            name: contract.name,
            lanes: contract.consumers.filter((other) => other !== lane.id),
          })),
        uses: snapshot.contracts
          .filter((contract) => contract.consumers.includes(lane.id))
          .map((contract) => ({
            name: contract.name,
            lanes: contract.provider === null ? [] : [contract.provider],
          })),
        requests: snapshot.inbox.filter((item) => item.lane === lane.id),
      };
    }),
    strays: snapshot.tasks.filter((task) => !laneIds.has(task.lane)),
    shared: snapshot.shared,
    withoutLane: snapshot.members.filter((member) => member.lanes.length === 0),
  };
}

/**
 * The contracts worth drawing as interchanges: those whose giving and using
 * lanes include at least two lanes on the team. Each gets its own column.
 */
function interchanges(snapshot: Snapshot): Interchange[] {
  const rowOf = new Map(snapshot.lanes.map((lane, index) => [lane.id, index]));
  const result: Interchange[] = [];
  for (const contract of snapshot.contracts) {
    const ends = [contract.provider, ...contract.consumers].filter(
      (lane): lane is string => lane !== null,
    );
    const stops = [...new Set(ends.flatMap((lane) => rowOf.get(lane) ?? []))].sort((a, b) => a - b);
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (first !== undefined && last !== undefined && first !== last) {
      result.push({ name: contract.name, slot: result.length, from: first, to: last, stops });
    }
  }
  return result;
}

/** How an interchange meets the lane in row `row` (see InterchangePart). */
export function interchangeAt(interchange: Interchange, row: number): InterchangePart {
  if (row < interchange.from || row > interchange.to) {
    return null;
  }
  if (row === interchange.from) {
    return 'top';
  }
  if (row === interchange.to) {
    return 'bottom';
  }
  return interchange.stops.includes(row) ? 'stop' : 'pass';
}

/**
 * A lane's state in a few words, for the left of its line and its tile:
 * read down the page, and you know who is doing what.
 * - working: someone is on a task and committing;
 * - quiet: every task in progress has gone without commits (docs/SPEC.md section 14.1);
 * - review: nothing in progress, something waiting for review;
 * - idle: nothing in progress, tasks waiting to start;
 * - empty: no tasks at all; done: every task is done.
 */
export interface LaneStatus {
  tone: 'working' | 'quiet' | 'review' | 'idle' | 'empty' | 'done';
  text: string;
  /** The task the words are about, if any. */
  taskId: string | null;
}

export function laneStatus(lane: LaneRow, now: Date): LaneStatus {
  const working = lane.current.filter((task) => task.state === 'in-progress');
  const active = working.filter((task) => !task.quiet);
  const reviewing = lane.current.filter((task) => task.state === 'in-review');
  const first = active[0];
  if (first !== undefined) {
    const more = active.length > 1 ? ` and ${count(active.length - 1, 'more task')}` : '';
    const age =
      first.lastCommitAt === null ? '' : ` · ${formatAge(new Date(first.lastCommitAt), now)}`;
    return { tone: 'working', text: `Working on ${first.title}${more}${age}`, taskId: first.id };
  }
  const quiet = working[0];
  if (quiet !== undefined) {
    const text =
      quiet.lastCommitAt === null
        ? `No commits yet on ${quiet.title}`
        : `No commits for ${formatDuration(new Date(quiet.lastCommitAt), now)} on ${quiet.title}`;
    return { tone: 'quiet', text, taskId: quiet.id };
  }
  const review = reviewing[0];
  if (review !== undefined) {
    return { tone: 'review', text: `Waiting for review: ${review.title}`, taskId: review.id };
  }
  const next = lane.next[0];
  if (next !== undefined) {
    return { tone: 'idle', text: `Nothing in progress · next: ${next.title}`, taskId: next.id };
  }
  return lane.total === 0
    ? { tone: 'empty', text: 'No tasks yet', taskId: null }
    : { tone: 'done', text: 'All done', taskId: null };
}

/**
 * How Tiles lays out N lanes so they fill one screen, for the projector:
 * up to three side by side, four as two by two, then rows of four at most.
 */
export function tileGrid(lanes: number): { columns: number; rows: number } {
  const columns =
    lanes <= 3 ? Math.max(lanes, 1) : lanes === 4 ? 2 : Math.min(4, Math.ceil(lanes / 2));
  return { columns, rows: Math.max(1, Math.ceil(lanes / columns)) };
}

/**
 * A short, unique label per lane for its round bullet, like a metro line's
 * letter: the first letter, or more letters when two lanes start alike
 * ("api" and "auth" become "AP" and "AU"). At most three letters.
 */
export function bulletLabels(ids: string[]): Map<string, string> {
  const letters = new Map(ids.map((id) => [id, id.replace(/[^a-z0-9]/gi, '').toUpperCase()]));
  const labels = new Map<string, string>();
  for (const id of ids) {
    const own = letters.get(id) || '?';
    let size = 1;
    const clashes = (length: number) =>
      ids.some(
        (other) => other !== id && (letters.get(other) ?? '').startsWith(own.slice(0, length)),
      );
    while (size < Math.min(own.length, 3) && clashes(size)) {
      size += 1;
    }
    labels.set(id, own.slice(0, size));
  }
  return labels;
}

/**
 * What a task's newest commit says, for people: without the "T-012: " in
 * front, and in words for the commits that start and done make themselves.
 * Null when there's nothing to say.
 */
export function commitMessage(task: Pick<SnapshotTask, 'id' | 'lastCommitSubject'>): string | null {
  const subject = task.lastCommitSubject?.trim() ?? '';
  const prefix = `${task.id}:`;
  const text = subject.startsWith(prefix) ? subject.slice(prefix.length).trim() : subject;
  if (text === '') {
    return null;
  }
  if (text === 'start') {
    return 'Started the task';
  }
  const takeover = /^start \(taking over from (.+)\)$/.exec(text);
  if (takeover !== null) {
    return `Took it over from ${takeover[1] ?? 'a teammate'}`;
  }
  if (text === 'done') {
    return 'Marked it done';
  }
  return text;
}

/** The two ways to see the lanes; each person's choice is remembered in their browser. */
export const LANE_VIEWS = ['lines', 'tiles'] as const;
export type LaneViewName = (typeof LANE_VIEWS)[number];

/** A stored choice, or the default (lines) when there's none or it's unknown. */
export function parseLaneView(stored: string | null): LaneViewName {
  return LANE_VIEWS.find((view) => view === stored) ?? 'lines';
}
