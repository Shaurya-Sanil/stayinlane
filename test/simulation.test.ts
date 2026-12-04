// The team simulation: three teammates, one shared remote, the real CLI.
// This is the test that proves collaboration actually works (docs/BRIEF.md
// section 10). It grows as each command is built. The steps run in order
// and share one "world", like a real team's day.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_BUDGETS } from '../src/core/budgets.js';
import { blockBody } from '../src/core/markers.js';
import { estimateTokens } from '../src/core/text.js';
import { gitIn, runCli } from './helpers/sandbox.js';
import { createWorld, type World } from './helpers/team-world.js';

let world: World;

beforeAll(async () => {
  world = await createWorld();
});

afterAll(async () => {
  await world.cleanup();
});

/** Runs the CLI and fails the test with the CLI's own error output if it fails. */
async function cli(clone: string, ...args: string[]) {
  const result = await runCli(clone, ...args);
  expect(result.code, `stayinlane ${args.join(' ')}\n${result.stderr}`).toBe(0);
  return result;
}

describe('team simulation', () => {
  it('the leader sets up the team with init', async () => {
    const result = await cli(
      world.leader,
      'init',
      '--yes',
      '--project',
      'Campus Eats',
      '--member',
      'shaurya',
      '--name',
      'Shaurya',
      '--agents',
      'claude',
    );
    expect(result.stdout).toContain('Shared with the team');

    expect(await gitIn(world.remote, 'show', 'main:.team/team.yml')).toContain(
      'project: Campus Eats',
    );
    const agents = await gitIn(world.remote, 'show', 'main:AGENTS.md');
    expect(estimateTokens(blockBody(agents, 'html') ?? '')).toBeLessThanOrEqual(
      DEFAULT_BUDGETS.agentsBlock,
    );
    expect(await gitIn(world.remote, 'show', 'main:CLAUDE.md')).toContain('@AGENTS.md');
  });

  it('refuses to set up twice', async () => {
    const result = await runCli(world.leader, 'init', '--yes');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('already uses stayinlane');
  });

  it('the leader adds teammates, lanes and tasks', async () => {
    const L = world.leader;
    await cli(L, 'member', 'add', 'riya', '--name', 'Riya');
    await cli(L, 'member', 'add', 'arjun', '--name', 'Arjun');
    await cli(
      L,
      'lane',
      'add',
      'auth',
      '--paths',
      'src/auth/**',
      '--owner',
      'riya',
      '--notes',
      'Use the useAuth() hook for all session access.',
    );
    await cli(L, 'lane', 'add', 'ui', '--paths', 'src/ui/**', '--owner', 'arjun');
    const login = await cli(
      L,
      'task',
      'new',
      'Login page',
      '--lane',
      'auth',
      '--owner',
      'riya',
      '--goal',
      'Email + password login form.',
    );
    expect(login.stdout).toContain('Created T-001: .team/tasks/T-001-login-page.md');
    await cli(
      L,
      'task',
      'new',
      'Navbar',
      '--lane',
      'ui',
      '--owner',
      'arjun',
      '--goal',
      'Top navigation bar.',
    );
    await cli(L, 'task', 'new', 'Footer', '--lane', 'ui');
    const assign = await cli(L, 'assign', 'T-003', 'riya');
    expect(assign.stderr).toContain("riya doesn't own lane ui");

    expect(await gitIn(world.remote, 'show', 'main:src/auth/AGENTS.md')).toContain(
      'Lane: auth (owner: Riya). Use the useAuth() hook for all session access.',
    );
    expect(await gitIn(world.remote, 'show', 'main:.team/tasks/T-003-footer.md')).toContain(
      'owner: riya',
    );
    // The leader's working copy stays clean: every change was committed and pushed.
    expect(await gitIn(L, 'status', '--porcelain')).toBe('');
  });

  it('explains mistakes with a fix', async () => {
    const wrongLane = await runCli(world.leader, 'task', 'new', 'X', '--lane', 'nope');
    expect(wrongLane.code).toBe(1);
    expect(wrongLane.stderr).toContain(`Error: there's no lane called "nope".`);
    expect(wrongLane.stderr).toContain('Fix: use one of: auth, ui');

    const unknownFlag = await runCli(world.leader, 'task', 'new', 'X', '--lame', 'ui');
    expect(unknownFlag.code).toBe(2);
  });

  it('teammates get the setup with a normal git pull, and generated files match everywhere', async () => {
    for (const clone of [world.riya, world.arjun]) {
      await gitIn(clone, 'pull', '-q');
    }
    for (const clone of [world.leader, world.riya, world.arjun]) {
      await cli(clone, 'generate', '--check');
    }
  });
});
