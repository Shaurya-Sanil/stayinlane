// The less common paths through `sync`: sharing team changes made offline,
// telling you when main gets something your task depends on, and being
// offline. (The everyday path is covered by the team simulation.)

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gitIn, runCli, writeRepoFile } from './helpers/sandbox.js';
import { createWorld, type World } from './helpers/team-world.js';

let world: World;

/** Runs the CLI and fails with its own error output if it fails. */
async function cli(clone: string, ...args: string[]) {
  const result = await runCli(clone, ...args);
  expect(result.code, `stayinlane ${args.join(' ')}\n${result.stderr}`).toBe(0);
  return result;
}

beforeAll(async () => {
  world = await createWorld();
  const L = world.leader;
  await cli(L, 'init', '--yes', '--project', 'Demo', '--member', 'shaurya', '--name', 'Shaurya');
  await cli(L, 'member', 'add', 'riya', '--name', 'Riya');
  await cli(L, 'member', 'add', 'arjun', '--name', 'Arjun');
  await cli(L, 'lane', 'add', 'api', '--paths', 'api/**', '--owner', 'riya');
  await cli(L, 'lane', 'add', 'ui', '--paths', 'ui/**', '--owner', 'arjun');
  await cli(L, 'task', 'new', 'Signup API', '--lane', 'api', '--owner', 'riya');
  await cli(
    L,
    'task',
    'new',
    'Signup page',
    '--lane',
    'ui',
    '--owner',
    'arjun',
    '--depends',
    'T-001',
  );
  await cli(world.riya, 'join', 'riya');
  await cli(world.arjun, 'join', 'arjun');
});

afterAll(async () => {
  await world.cleanup();
});

/** Cuts the leader off from the remote while `work` runs. */
async function offline(work: () => Promise<void>): Promise<void> {
  await gitIn(world.leader, 'remote', 'set-url', 'origin', `${world.remote}-unreachable`);
  try {
    await work();
  } finally {
    await gitIn(world.leader, 'remote', 'set-url', 'origin', world.remote);
  }
}

describe('sync', () => {
  it('shares team changes the leader made offline', async () => {
    // Catch up first (Riya and Arjun joined since the leader last fetched).
    expect((await cli(world.leader, 'sync')).stdout).toContain('Updated your main');

    await offline(async () => {
      const saved = await cli(world.leader, 'task', 'new', 'Later', '--lane', 'api');
      expect(saved.stderr).toContain('saved on this computer only');

      const failed = await runCli(world.leader, 'sync');
      expect(failed.code).toBe(1);
      expect(failed.stderr).toContain("Error: couldn't sync: couldn't reach origin");
    });

    const sync = await cli(world.leader, 'sync');
    expect(sync.stdout).toContain('Shared your saved team changes (1 commit pushed to main).');
    expect(await gitIn(world.remote, 'ls-tree', '--name-only', 'main', '.team/tasks/')).toContain(
      'T-003-later.md',
    );
  });

  it('explains a main that changed on both sides, and never rewrites it', async () => {
    await offline(async () => {
      await cli(world.leader, 'task', 'new', 'Even later', '--lane', 'api');
    });
    // Meanwhile, someone else pushed to main.
    await gitIn(world.riya, 'pull', '-q');
    await gitIn(world.riya, 'commit', '-q', '--allow-empty', '-m', 'unrelated work');
    await gitIn(world.riya, 'push', '-q', 'origin', 'main');

    const stuck = await cli(world.leader, 'sync');
    expect(stuck.stderr).toContain('Warning: your main and origin/main have both changed.');
    expect(stuck.stderr).toContain(
      'Fix: git switch main && git pull --no-rebase && git push   (a merge; nothing is rewritten)',
    );
    // Following the fix works, and then sync is happy.
    await gitIn(world.leader, 'pull', '-q', '--no-rebase', '--no-edit');
    await gitIn(world.leader, 'push', '-q');
    expect((await cli(world.leader, 'sync')).stdout).toContain('Your main is up to date.');
  });

  it('tells you when main gets something your task depends on', async () => {
    await cli(world.arjun, 'start', 'T-002');
    const started = await cli(world.riya, 'start', 'T-001');
    expect(started.stderr).toBe('');
    await writeRepoFile(world.riya, 'api/signup.ts', 'export {};\n');
    await gitIn(world.riya, 'add', '-A');
    await gitIn(world.riya, 'commit', '-q', '-m', 'T-001: signup endpoint');
    await cli(world.riya, 'done');

    await gitIn(world.leader, 'fetch', '-q');
    await gitIn(
      world.leader,
      'merge',
      '--no-ff',
      '-q',
      '-m',
      'Merge T-001',
      'origin/lanes/T-001-signup-api',
    );
    await gitIn(world.leader, 'push', '-q', 'origin', 'main');

    // Arjun is on his task branch: sync moves his main, not his branch, and says why it matters.
    const sync = await cli(world.arjun, 'sync');
    expect(sync.stdout).toContain('T-001 Signup API is done');
    expect(sync.stderr).toContain('T-001 Signup API is done on main, and T-002 depends on it.');
    expect(sync.stderr).toContain('Fix: git merge origin/main');
    expect(await gitIn(world.arjun, 'branch', '--show-current')).toBe('lanes/T-002-signup-page');
    expect(await gitIn(world.arjun, 'rev-parse', 'main')).toBe(
      await gitIn(world.remote, 'rev-parse', 'main'),
    );
  });
});
