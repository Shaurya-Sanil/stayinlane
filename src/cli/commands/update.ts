// stayonlane update [--json]

import { parseArgs } from 'node:util';
import { loadView, requireMe } from '../../core/ops/view.js';
import { openRepo } from '../../core/repo.js';
import { loadSnapshot } from '../../core/snapshot.js';
import { writeState } from '../../core/state.js';
import { buildUpdate, renderUpdate, updateStart } from '../../core/update.js';
import { parseOrExplain } from '../args.js';
import { say, sayJson } from '../output.js';

export const usage = `Usage: stayonlane update [--json]

Your update for the group, ready to paste into the group chat: what you
finished since your last update, what you're on, what's next, what you're
waiting on, and whose tasks can go ahead now. The first one covers the last
24 hours. Your AI runs it after done, or when it stops before a task is
finished, and shows it to you. Offline: run sync first for the latest.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({ args, options: { json: { type: 'boolean' } }, strict: true }),
  );
  const repo = await openRepo(cwd);
  const view = await loadView(repo);
  const me = requireMe(view);
  const now = new Date();
  const snapshot = await loadSnapshot(repo, 'local', now, view);
  const update = buildUpdate(snapshot, me.id, updateStart(snapshot.lastUpdateAt, now), now);
  if (update === null) {
    return;
  }

  if (values.json === true) {
    sayJson(update);
  } else {
    say(renderUpdate(update, now));
    say();
    say('Paste it into your group chat. Your next update starts from here.');
  }
  await writeState(repo, { lastUpdateAt: now.toISOString() });
}
