// The updates on the board (docs/SPEC.md section 15.4): the same text as
// `stayonlane update`, from the same core code, so what you copy here is
// what the terminal prints.

import type { Snapshot } from '../../core/snapshot-types.js';
import { buildUpdate, renderUpdate, updateStart, type Update } from '../../core/update.js';

export interface ShownUpdate {
  update: Update;
  /** As it will be pasted. */
  text: string;
}

/** An update is as of the snapshot: that's when its facts were read. */
export function asOf(snapshot: Snapshot): Date {
  return new Date(snapshot.generatedAt);
}

/** Yours, since your last `update` on this computer (null if you haven't joined). */
export function yourUpdate(snapshot: Snapshot, now = asOf(snapshot)): ShownUpdate | null {
  if (snapshot.me === null) {
    return null;
  }
  const update = buildUpdate(
    snapshot,
    snapshot.me.id,
    updateStart(snapshot.lastUpdateAt, now),
    now,
  );
  return update === null ? null : { update, text: renderUpdate(update, now) };
}

export interface TeamUpdates {
  /** Everyone who finished something or committed in the last 24 hours, in team order. */
  news: ShownUpdate[];
  /** The names of everyone else. */
  quiet: string[];
  /** All the news in one text, for the group chat. */
  all: string;
}

/** Each person's last 24 hours. */
export function teamUpdates(snapshot: Snapshot, now = asOf(snapshot)): TeamUpdates {
  const updates = snapshot.members
    .map((member) => buildUpdate(snapshot, member.id, null, now))
    .filter((update): update is Update => update !== null);
  const news = updates
    .filter((update) => hasNews(update))
    .map((update) => ({ update, text: renderUpdate(update, now) }));
  return {
    news,
    quiet: updates.filter((update) => !hasNews(update)).map((update) => update.member.name),
    all: news.map((shown) => shown.text).join('\n\n'),
  };
}

/** Something finished, or a commit, inside the window. A task open for days without either isn't news. */
function hasNews(update: Update): boolean {
  const since = Date.parse(update.since);
  return (
    update.done.length > 0 ||
    update.now.some((task) => task.lastCommitAt !== null && Date.parse(task.lastCommitAt) >= since)
  );
}
