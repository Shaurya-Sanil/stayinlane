// `member remove`: taking someone off the team without losing work. It
// refuses while they have a task in progress or are a lane's only owner, and
// otherwise leaves their to-do tasks for others.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gitIn, runCli } from './helpers/sandbox.js';
import { createWorld, type World } from './helpers/team-world.js';

let world: World;

/** Runs the CLI and fails with its own error output if it fails. */
async function cli(clone: string, ...args: string[]) {
  const result = await runCli(clone, ...args);
  expect(result.code, `stayonlane ${args.join(' ')}\n${result.stderr}`).toBe(0);
  return result;
}

beforeAll(async () => {
  world = await createWorld();
  const L = world.leader;
  await cli(L, 'init', '--yes', '--project', 'Demo', '--member', 'shaurya', '--name', 'Shaurya');
  await cli(L, 'member', 'add', 'riya', '--name', 'Riya');
  await cli(L, 'member', 'add', 'arjun', '--name', 'Arjun');
  await cli(L, 'lane', 'add', 'api', '--paths', 'api/**', '--owner', 'riya');
  await cli(L, 'lane', 'add', 'ui', '--paths', 'ui/**', '--owner', 'arjun,riya');
  await cli(L, 'task', 'new', 'Signup API', '--lane', 'api', '--owner', 'riya');
  await cli(L, 'task', 'new', 'Signup page', '--lane', 'ui', '--owner', 'arjun');
  await cli(L, 'task', 'new', 'Profile page', '--lane', 'ui', '--owner', 'arjun');
  await cli(world.arjun, 'join', 'arjun');
});

afterAll(async () => {
  await world.cleanup();
});

describe('member remove', () => {
  it('refuses while they have a task in progress, and says how to fix it', async () => {
    await cli(world.arjun, 'start', 'T-003');
    const refused = await runCli(world.leader, 'member', 'remove', 'arjun');
    expect(refused.code).toBe(1);
    expect(refused.stderr).toContain('Error: Arjun has T-003 Profile page in progress.');
    expect(refused.stderr).toContain('Fix: give it to someone first:');
  });

  it('refuses to leave a lane with nobody, or to remove you', async () => {
    const alone = await runCli(world.leader, 'member', 'remove', 'riya');
    expect(alone.code).toBe(1);
    expect(alone.stderr).toContain('Riya is the only owner of lane api');
    const self = await runCli(world.leader, 'member', 'remove', 'shaurya');
    expect(self.stderr).toContain("Error: you can't remove yourself.");
  });

  it('removes them once their work has a new owner, and keeps their to-do tasks', async () => {
    await cli(world.leader, 'assign', 'T-003', 'riya', '--force');
    const removed = await cli(world.leader, 'member', 'remove', 'arjun');
    expect(removed.stdout).toContain('Removed arjun from the team.');
    expect(removed.stdout).toContain('Their to-do tasks now have no owner: T-002.');

    const main = (file: string) => gitIn(world.remote, 'show', `main:${file}`);
    expect(
      await gitIn(world.remote, 'ls-tree', '--name-only', 'main', '.team/members/'),
    ).not.toContain('arjun.yml');
    // Still a lane, now Riya's alone; the task is open for anyone in it.
    expect(await main('.team/team.yml')).toMatch(/id: ui\n\s+owners: \[ ?riya ?\]/);
    expect(await main('.team/tasks/T-002-signup-page.md')).not.toContain('owner:');
    // The team still checks out.
    await cli(world.leader, 'check');
  });
});
