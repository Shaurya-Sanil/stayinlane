// `update` (docs/SPEC.md section 14.8): one person's update for the group.
// What they finished since their last update, what they're on, what's next,
// what they're waiting on, and whose work their finished tasks let go ahead.
//
// The AI runs it after `done` and shows it to its person, who pastes it into
// the group chat: everyone gets something real to say about their part.
// Built only from the snapshot (no Node imports, types only), so the board
// shows the same text.

import { formatDay, localDay } from './hand-in.js';
import type { Snapshot, SnapshotTask, TaskState } from './snapshot-types.js';
import { formatAge } from './staleness.js';

export interface UpdateTask {
  id: string;
  title: string;
}

export interface Update {
  project: string;
  member: { id: string; name: string; lanes: string[] };
  /** The start of the window (ISO time). */
  since: string;
  /** True when there's no earlier update: the window is the last 24 hours. */
  firstTime: boolean;
  /** Finished in the window, in the order they were finished. */
  done: (UpdateTask & { waitingToMerge: boolean })[];
  /** In progress now, with the newest commit on its branch. */
  now: (UpdateTask & { lastCommitAt: string | null; lastCommitSubject: string | null })[];
  /** Their tasks still to do, by number. */
  next: UpdateTask[];
  /** Unfinished tasks their own work needs first. */
  waitingOn: (UpdateTask & { owner: string | null; state: TaskState })[];
  /**
   * Other people's tasks that can go ahead, thanks to what they finished.
   * `afterMerge`: its dependencies still waiting to merge (empty: it can start now).
   */
  readyForOthers: (UpdateTask & { owner: string; after: string; afterMerge: string[] })[];
  /** Their ideas and requests still waiting in the inbox. */
  asked: { kind: 'idea' | 'request'; lane: string | null; title: string }[];
}

/** How far back an update looks when there's no earlier one. */
export const FIRST_UPDATE_HOURS = 24;

/**
 * Where your next update starts: your last one, from state.json. Null (the
 * last 24 hours) if there's none, or if it's in the future (a changed clock
 * would otherwise hide everything).
 */
export function updateStart(lastUpdateAt: string | null, now: Date): Date | null {
  if (lastUpdateAt === null) {
    return null;
  }
  const at = Date.parse(lastUpdateAt);
  return Number.isNaN(at) || at > now.getTime() ? null : new Date(at);
}

/**
 * The update for one member since `since` (null: no earlier update, so the
 * last 24 hours). Null if there's no such member.
 */
export function buildUpdate(
  snapshot: Snapshot,
  memberId: string,
  since: Date | null,
  now: Date,
): Update | null {
  const member = snapshot.members.find((m) => m.id === memberId);
  if (member === undefined) {
    return null;
  }
  const start = since ?? new Date(now.getTime() - FIRST_UPDATE_HOURS * 60 * 60 * 1000);
  // Commit times are whole seconds, so compare whole seconds: a task finished
  // in the same second as your last update still counts as news.
  const startSecond = Math.floor(start.getTime() / 1000) * 1000;
  const nameOf = (id: string | null) =>
    id === null ? null : (snapshot.members.find((m) => m.id === id)?.name ?? id);
  const byId = new Map(snapshot.tasks.map((task) => [task.id, task]));
  const doneAt = new Map((snapshot.report?.taskDates ?? []).map((d) => [d.id, d.doneAt]));
  const finished = (task: SnapshotTask | undefined) =>
    task !== undefined && (task.state === 'done' || task.state === 'in-review');

  const mine = snapshot.tasks.filter((task) => task.owner === memberId);
  const done = mine
    .filter((task) => finished(task))
    .map((task) => ({ task, at: doneAt.get(task.id) ?? null }))
    .filter((entry): entry is { task: SnapshotTask; at: string } => {
      return entry.at !== null && Date.parse(entry.at) >= startSecond;
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const doneIds = new Set(done.map((entry) => entry.task.id));
  const open = mine.filter((task) => task.state === 'in-progress' || task.state === 'todo');

  return {
    project: snapshot.project,
    member: { id: member.id, name: member.name, lanes: member.lanes },
    since: start.toISOString(),
    firstTime: since === null,
    done: done.map(({ task }) => ({
      id: task.id,
      title: task.title,
      waitingToMerge: task.state === 'in-review',
    })),
    now: mine
      .filter((task) => task.state === 'in-progress')
      .map((task) => ({
        id: task.id,
        title: task.title,
        lastCommitAt: task.lastCommitAt,
        lastCommitSubject: task.lastCommitSubject,
      })),
    next: mine.filter((task) => task.state === 'todo').map(ref),
    waitingOn: unique(open.flatMap((task) => task.dependsOn))
      .map((id) => byId.get(id))
      .filter((task): task is SnapshotTask => task !== undefined && !finished(task))
      .map((task) => ({ ...ref(task), owner: nameOf(task.owner), state: task.state })),
    readyForOthers: snapshot.tasks
      .filter(
        (task) =>
          task.owner !== null &&
          task.owner !== memberId &&
          task.state === 'todo' &&
          task.dependsOn.some((id) => doneIds.has(id)) &&
          // Only when nothing else holds it back.
          task.dependsOn.every((id) => finished(byId.get(id))),
      )
      .map((task) => ({
        ...ref(task),
        owner: nameOf(task.owner) ?? '',
        after: task.dependsOn.find((id) => doneIds.has(id)) ?? '',
        afterMerge: task.dependsOn.filter((id) => byId.get(id)?.state === 'in-review'),
      })),
    asked: snapshot.inbox
      .filter((item) => item.from === memberId)
      .map((item) => ({ kind: item.kind, lane: item.lane, title: item.title })),
  };
}

function ref(task: SnapshotTask): UpdateTask {
  return { id: task.id, title: task.title };
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

// ---------------------------------------------------------------------------
// The text: plain ASCII, short, ready to paste into WhatsApp or Discord.

/** How many of the next tasks are named before "and N more". */
const NEXT_SHOWN = 2;

export function renderUpdate(update: Update, now: Date): string {
  const lanes = update.member.lanes.length > 0 ? update.member.lanes.join(', ') : 'no lane yet';
  const lines = [
    `${update.member.name} (${lanes}), update for ${update.project} ${sinceLabel(update, now)}:`,
  ];
  const item = (label: string, parts: string[]) => {
    if (parts.length > 0) {
      lines.push(`- ${label}: ${parts.join('; ')}.`);
    }
  };
  item(
    'Done',
    update.done.map((t) => `${t.id} ${t.title}${t.waitingToMerge ? ' (waiting to merge)' : ''}`),
  );
  item(
    'Now',
    update.now.map((t) => {
      const commit =
        t.lastCommitAt === null
          ? 'no commits yet'
          : `last commit "${t.lastCommitSubject ?? ''}", ${formatAge(new Date(t.lastCommitAt), now)}`;
      return `${t.id} ${t.title} (${commit})`;
    }),
  );
  const more = update.next.length - NEXT_SHOWN;
  item('Next', [
    ...update.next.slice(0, NEXT_SHOWN).map((t) => `${t.id} ${t.title}`),
    ...(more > 0 ? [`and ${more} more`] : []),
  ]);
  item(
    'Waiting on',
    update.waitingOn.map(
      (t) => `${t.id} ${t.title} (${t.owner ?? 'nobody yet'}, ${STATE_WORDS[t.state]})`,
    ),
  );
  item(
    'Ready for others',
    update.readyForOthers.map((t) =>
      t.afterMerge.length > 0
        ? `${t.owner} can start ${t.id} ${t.title} once ${t.afterMerge.join(' and ')} ${t.afterMerge.length > 1 ? 'are' : 'is'} merged`
        : `${t.owner} can start ${t.id} ${t.title} (it waited on ${t.after})`,
    ),
  );
  item(
    'Waiting for a decision',
    update.asked.map((a) =>
      a.kind === 'request'
        ? `my request to ${a.lane ?? 'a lane'}, "${a.title}"`
        : `my idea "${a.title}"`,
    ),
  );
  if (lines.length === 1) {
    lines.push('- Nothing finished or in progress yet.');
  }
  return lines.join('\n');
}

const STATE_WORDS: Record<TaskState, string> = {
  todo: 'to do',
  'in-progress': 'in progress',
  'in-review': 'waiting to merge',
  done: 'done',
};

/** "since 10:30 today", "since yesterday 18:05", "since 3 Dec 2026", or "in the last 24 hours". */
export function sinceLabel(update: Pick<Update, 'since' | 'firstTime'>, now: Date): string {
  if (update.firstTime) {
    return `in the last ${FIRST_UPDATE_HOURS} hours`;
  }
  const since = new Date(update.since);
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(since.getHours())}:${pad(since.getMinutes())}`;
  const day = localDay(since);
  if (day === localDay(now)) {
    return `since ${time} today`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day === localDay(yesterday)) {
    return `since yesterday ${time}`;
  }
  return `since ${formatDay(day)}`;
}
