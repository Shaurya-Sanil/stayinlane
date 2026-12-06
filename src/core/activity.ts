// Who's doing what, and how far along the team is (docs/SPEC.md section 14.1).
// Groups lose track of this fast: someone is stuck for days and nobody
// notices, or one person ends up doing everything. These numbers come from
// the board alone (task files and branch commit times), so they cost no
// extra git call.

import type { Board, BoardTask } from './board.js';
import type { Team } from './team.js';

const HOUR = 3_600_000;

export interface LaneProgress {
  lane: string;
  done: number;
  total: number;
}

export interface Progress {
  done: number;
  total: number;
  /** Lanes that have tasks, in team.yml order. */
  lanes: LaneProgress[];
}

/** How many tasks are done, overall and per lane. */
export function progressOf(team: Team, board: Board): Progress {
  const count = (entries: BoardTask[]) => ({
    done: entries.filter((entry) => entry.state === 'done').length,
    total: entries.length,
  });
  const lanes = team.config.lanes
    .map((lane) => ({
      lane: lane.id,
      ...count(board.tasks.filter((entry) => entry.task.lane === lane.id)),
    }))
    .filter((lane) => lane.total > 0);
  return { ...count(board.tasks), lanes };
}

/**
 * An in-progress task whose branch has had no commit for `quietAfterHours`.
 * It's a reason to ask "are you stuck?", never a verdict: people also think,
 * read and design without committing.
 */
export function isQuiet(entry: BoardTask, now: Date, quietAfterHours: number): boolean {
  return (
    entry.state === 'in-progress' &&
    entry.lastCommitAt !== null &&
    now.getTime() - entry.lastCommitAt.getTime() >= quietAfterHours * HOUR
  );
}

/** "4 days", "1 day", "7 hours", "1 hour": for "no commits for ...". */
export function formatDuration(since: Date, now: Date): string {
  const hours = Math.max(0, Math.floor((now.getTime() - since.getTime()) / HOUR));
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

export interface WorkItem {
  id: string;
  state: 'in-progress' | 'in-review';
  lastCommitAt: Date | null;
  quiet: boolean;
}

export interface Person {
  id: string;
  name: string;
  leader: boolean;
  lanes: string[];
  /** Tasks in progress or in review, by task number. */
  working: WorkItem[];
  /** Their tasks still to do. */
  todo: number;
}

/** Every member with their lanes and what they're working on, in team order. */
export function peopleOf(team: Team, board: Board, now: Date): Person[] {
  const quietAfter = team.config.settings.quietAfterHours;
  return team.members.map((member) => {
    const mine = board.tasks.filter((entry) => entry.task.owner === member.id);
    const working: WorkItem[] = mine
      .filter((entry) => entry.state === 'in-progress' || entry.state === 'in-review')
      .map((entry) => ({
        id: entry.task.id,
        state: entry.state === 'in-review' ? 'in-review' : 'in-progress',
        lastCommitAt: entry.lastCommitAt,
        quiet: isQuiet(entry, now, quietAfter),
      }));
    return {
      id: member.id,
      name: member.name,
      leader: member.role === 'leader',
      lanes: team.config.lanes
        .filter((lane) => lane.owners.includes(member.id))
        .map((lane) => lane.id),
      working,
      todo: mine.filter((entry) => entry.state === 'todo').length,
    };
  });
}
