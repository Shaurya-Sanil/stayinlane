// The web UI's data (docs/SPEC.md section 12.1): the team, the board and your
// brief, turned into one plain JSON object. Pure: no git, no files. It works
// on what loadView already read, so `ui` and `site` show exactly the same
// thing the terminal commands do.

import { isQuiet, progressOf } from './activity.js';
import type { BoardTask } from './board.js';
import { buildBrief, readTaskBody } from './brief.js';
import { loadView, type View } from './ops/view.js';
import { ARCHIVE_DIR, TASKS_DIR } from './paths.js';
import type { Repo } from './repo.js';
import type { Snapshot, SnapshotTask } from './snapshot-types.js';
import { lanesOf } from './team.js';

export interface SnapshotInput {
  view: View;
  /** The branch this folder is on. */
  branch: string | null;
  mode: Snapshot['mode'];
  now: Date;
}

/** Reads this repo (like `brief` and `status`, offline) and builds its snapshot. */
export async function loadSnapshot(
  repo: Repo,
  mode: Snapshot['mode'],
  now = new Date(),
): Promise<Snapshot> {
  const view = await loadView(repo);
  return buildSnapshot({ view, branch: repo.branch, mode, now });
}

export function buildSnapshot({ view, branch, mode, now }: SnapshotInput): Snapshot {
  const { team, board } = view;
  // The site is for everyone to read, so it has no "you" in it.
  const me = mode === 'local' ? view.me : null;

  return {
    version: 1,
    project: team.config.project,
    mode,
    me: me ? { id: me.id, name: me.name, role: me.role } : null,
    branch: mode === 'local' ? branch : null,
    // Emails are left out on purpose: the site is public.
    members: team.members.map((member) => ({
      id: member.id,
      name: member.name,
      role: member.role,
      github: member.github ?? null,
      lanes: lanesOf(team, member.id).map((lane) => lane.id),
    })),
    lanes: team.config.lanes.map((lane) => ({
      id: lane.id,
      owners: lane.owners,
      paths: lane.paths,
      notes: lane.notes ?? null,
    })),
    shared: team.config.shared,
    tasks: board.tasks.map((entry) =>
      snapshotTask(entry, now, team.config.settings.quietAfterHours),
    ),
    progress: progressOf(team, board),
    brief: me
      ? buildBrief({ team, me, board, branch, state: view.state, now, inbox: view.inbox })
      : null,
    fetchedAt: board.fetchedAt?.toISOString() ?? null,
    generatedAt: now.toISOString(),
    warnings: board.warnings,
    command: team.config.settings.command,
  };
}

function snapshotTask(entry: BoardTask, now: Date, quietAfterHours: number): SnapshotTask {
  const { task } = entry;
  const { goal, acceptance } = readTaskBody(task.body);
  // Once `done` has run (on the task branch, or merged), the file is in archive/.
  const archived = entry.state === 'in-review' || entry.state === 'done';
  return {
    id: task.id,
    title: task.title,
    lane: task.lane,
    owner: task.owner ?? null,
    state: entry.state,
    branch: entry.branch,
    file: `${archived ? ARCHIVE_DIR : TASKS_DIR}/${entry.fileName}`,
    goal,
    acceptance,
    dependsOn: task.dependsOn,
    contracts: task.contracts,
    lastCommitAt: entry.lastCommitAt?.toISOString() ?? null,
    quiet: isQuiet(entry, now, quietAfterHours),
  };
}
