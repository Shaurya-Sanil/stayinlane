// The board overlay (docs/SPEC.md section 5.3), tested on one small repo
// that has every situation at once: planned tasks, claims on local and
// fetched branches, a finished task waiting for review, a merged one, and
// two people on the same task.

import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadBoard } from '../src/core/board.js';
import { openRepo } from '../src/core/repo.js';
import { DEFAULT_SETTINGS } from '../src/core/team.js';
import { serializeTask, type TaskStatus } from '../src/core/tasks.js';
import { gitIn, makeRepo, makeTempDir, removeDir, writeRepoFile } from './helpers/sandbox.js';
import { PEOPLE } from './helpers/team-world.js';

let dir: string;
let repoDir: string;

function taskText(id: string, title: string, status: TaskStatus, owner?: string): string {
  return serializeTask({
    id,
    title,
    lane: 'auth',
    status,
    dependsOn: [],
    contracts: [],
    body: 'Goal: something.',
    ...(owner !== undefined && { owner }),
  });
}

/**
 * Commits file changes on a new branch made from main (null = delete).
 * With `fetched`, the branch then exists only as a remote branch, as if
 * a teammate pushed it and we fetched.
 */
async function commitOnBranch(
  branch: string,
  files: Record<string, string | null>,
  fetched = false,
): Promise<void> {
  const g = (...args: string[]) => gitIn(repoDir, ...args);
  await g('switch', '-q', '-c', branch, 'main');
  for (const [file, content] of Object.entries(files)) {
    if (content === null) {
      await g('rm', '-q', file);
    } else {
      await writeRepoFile(repoDir, file, content);
      await g('add', file);
    }
  }
  await g('commit', '-q', '-m', `work on ${branch}`);
  await g('switch', '-q', 'main');
  if (fetched) {
    await g('update-ref', `refs/remotes/origin/${branch}`, branch);
    await g('branch', '-q', '-D', branch);
  }
}

beforeAll(async () => {
  dir = await makeTempDir();
  repoDir = await makeRepo(path.join(dir, 'repo'), PEOPLE.leader, { firstCommit: true });

  // Main has the plan.
  const plan: Record<string, string> = {
    '.team/tasks/T-001-login.md': taskText('T-001', 'Login', 'todo', 'riya'),
    '.team/tasks/T-002-navbar.md': taskText('T-002', 'Navbar', 'todo', 'arjun'),
    '.team/tasks/T-003-footer.md': taskText('T-003', 'Footer', 'todo'),
    '.team/tasks/T-005-search.md': taskText('T-005', 'Search', 'todo', 'riya'),
    '.team/archive/T-004-signup.md': taskText('T-004', 'Signup', 'done', 'riya'),
  };
  for (const [file, content] of Object.entries(plan)) {
    await writeRepoFile(repoDir, file, content);
  }
  await gitIn(repoDir, 'add', '.team');
  await gitIn(repoDir, 'commit', '-q', '-m', 'plan');

  // T-001: Riya started it on her own (local) branch.
  await commitOnBranch('lanes/T-001-login', {
    '.team/tasks/T-001-login.md': taskText('T-001', 'Login', 'in-progress', 'riya'),
  });
  // T-002: Arjun finished it: `done` moved the file to archive/ on his branch.
  await commitOnBranch(
    'lanes/T-002-navbar',
    {
      '.team/tasks/T-002-navbar.md': null,
      '.team/archive/T-002-navbar.md': taskText('T-002', 'Navbar', 'done', 'arjun'),
    },
    true,
  );
  // T-003: Arjun claimed it on the remote, and Riya claimed it here too.
  await commitOnBranch(
    'lanes/T-003-footer',
    { '.team/tasks/T-003-footer.md': taskText('T-003', 'Footer', 'in-progress', 'arjun') },
    true,
  );
  await commitOnBranch('lanes/T-003-footer', {
    '.team/tasks/T-003-footer.md': taskText('T-003', 'Footer', 'in-progress', 'riya'),
  });
  // T-004: merged long ago, but its old branch is still around.
  await commitOnBranch(
    'lanes/T-004-signup',
    { '.team/tasks/T-004-signup.md': taskText('T-004', 'Signup', 'in-progress', 'riya') },
    true,
  );
  // A protected-main team change branch is not a task.
  await commitOnBranch('lanes/team-add-member-meera', { 'notes.txt': 'x\n' }, true);
});

afterAll(async () => {
  await removeDir(dir);
});

describe('loadBoard', () => {
  it('overlays task branches on main', async () => {
    const board = await loadBoard(await openRepo(repoDir), DEFAULT_SETTINGS);
    const summary = board.tasks.map((entry) => [
      entry.task.id,
      entry.state,
      entry.task.owner ?? null,
      entry.branch,
    ]);

    expect(summary).toEqual([
      ['T-001', 'in-progress', 'riya', 'lanes/T-001-login'],
      ['T-002', 'in-review', 'arjun', 'lanes/T-002-navbar'],
      // Your own (local) copy wins over the fetched one...
      ['T-003', 'in-progress', 'riya', 'lanes/T-003-footer'],
      // ...archived on main always means done...
      ['T-004', 'done', 'riya', null],
      // ...and without a branch, main's copy is the state.
      ['T-005', 'todo', 'riya', null],
    ]);
    // ...but two people on one task is worth a warning.
    expect(board.warnings).toEqual([
      "T-003: your branch says riya is on it, but origin's says arjun.",
    ]);
    expect(board.tasks[0]?.onMain?.status).toBe('todo');
  });

  it("reports when teammates' data was last fetched", async () => {
    const repo = await openRepo(repoDir);
    expect((await loadBoard(repo, DEFAULT_SETTINGS)).fetchedAt).toBeNull();

    await writeFile(path.join(repo.commonDir, 'FETCH_HEAD'), '');
    expect((await loadBoard(repo, DEFAULT_SETTINGS)).fetchedAt).toBeInstanceOf(Date);
  });
});
