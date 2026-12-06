// The web UI's data (docs/SPEC.md section 12.1), read from a real little
// team: the same board `status` shows and the same brief `brief` prints,
// as JSON, without anyone's email.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openRepo } from '../src/core/repo.js';
import { loadSnapshot } from '../src/core/snapshot.js';
import { runCli } from './helpers/sandbox.js';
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
  await cli(L, 'member', 'add', 'riya', '--name', 'Riya', '--github', 'riya-s');
  await cli(L, 'lane', 'add', 'auth', '--paths', 'src/auth/**', '--owner', 'riya');
  await cli(
    L,
    'task',
    'new',
    'Login page',
    '--lane',
    'auth',
    '--owner',
    'riya',
    '--goal',
    'A form.',
  );
  await cli(L, 'task', 'new', 'Signup', '--lane', 'auth');
  await cli(world.riya, 'join', 'riya');
  await cli(world.riya, 'start', 'T-001');
});

afterAll(async () => {
  await world.cleanup();
});

describe('snapshot', () => {
  it('has the board, the team and your brief', async () => {
    const snapshot = await loadSnapshot(await openRepo(world.riya), 'local');

    expect(snapshot).toMatchObject({
      version: 1,
      project: 'Demo',
      mode: 'local',
      me: { id: 'riya', name: 'Riya', role: 'member' },
      branch: 'lanes/T-001-login-page',
      lanes: [{ id: 'auth', owners: ['riya'], paths: ['src/auth/**'], notes: null }],
      command: 'npx stayinlane',
    });
    expect(snapshot.tasks).toEqual([
      {
        id: 'T-001',
        title: 'Login page',
        lane: 'auth',
        owner: 'riya',
        state: 'in-progress',
        branch: 'lanes/T-001-login-page',
        file: '.team/tasks/T-001-login-page.md',
        goal: 'A form.',
        acceptance: ['TODO: how we know it works'],
        dependsOn: [],
        contracts: [],
        // Riya's branch got its claim commit moments ago.
        lastCommitAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) as unknown as string,
        quiet: false,
      },
      expect.objectContaining({ id: 'T-002', owner: null, state: 'todo', lastCommitAt: null }),
    ]);
    expect(snapshot.progress).toEqual({
      done: 0,
      total: 2,
      lanes: [{ lane: 'auth', done: 0, total: 2 }],
    });
    expect(snapshot.members).toContainEqual({
      id: 'riya',
      name: 'Riya',
      role: 'member',
      github: 'riya-s',
      lanes: ['auth'],
    });
    expect(snapshot.brief?.current?.id).toBe('T-001');
    expect(snapshot.fetchedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });

  it("never contains anyone's email", async () => {
    const snapshot = await loadSnapshot(await openRepo(world.riya), 'local');
    expect(JSON.stringify(snapshot)).not.toContain('@example.com');
  });

  it('has no "you" on the public site', async () => {
    const snapshot = await loadSnapshot(await openRepo(world.riya), 'site');

    expect(snapshot).toMatchObject({ mode: 'site', me: null, brief: null, branch: null });
    expect(snapshot.tasks.map((task) => task.state)).toEqual(['in-progress', 'todo']);
  });
});
