// The team simulation: three teammates, one shared remote, the real CLI.
// This is the test that proves collaboration actually works (docs/BRIEF.md
// section 10). It grows as each command is built. The steps run in order
// and share one "world", like a real team's day.

import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_BUDGETS } from '../src/core/budgets.js';
import { blockBody } from '../src/core/markers.js';
import { estimateTokens } from '../src/core/text.js';
import { gitIn, runCli, setIdentity } from './helpers/sandbox.js';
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

  it('teammates join from clones made before init, both at once', async () => {
    // Riya and Arjun cloned the repo before the leader ran init, so their
    // copies have no .team/ at all. join downloads the latest main itself.
    // Running both at once makes them race to push; the loser retries.
    const [riya, arjun] = await Promise.all([
      cli(world.riya, 'join', 'riya'),
      cli(world.arjun, 'join', 'arjun'),
    ]);

    expect(riya.stdout).toContain(
      'Welcome, Riya! Your git email (riya@example.com) is now linked to riya.',
    );
    expect(riya.stdout).toContain('Your lanes: auth (src/auth/**)');
    expect(riya.stdout).toContain('T-001  Login page  [todo]');
    expect(riya.stdout).toContain('T-003  Footer  [todo]');
    expect(riya.stdout).toContain('Next: npx stayinlane start T-001');
    expect(arjun.stdout).toContain('Next: npx stayinlane start T-002');
    // No warnings: join also brought their files on disk up to date.
    expect(riya.stderr).toBe('');
    expect(arjun.stderr).toBe('');

    // Each join changed only that person's own file, so both landed on main.
    expect(await gitIn(world.remote, 'show', 'main:.team/members/riya.yml')).toContain(
      'emails: [riya@example.com]',
    );
    expect(await gitIn(world.remote, 'show', 'main:.team/members/arjun.yml')).toContain(
      'emails: [arjun@example.com]',
    );
  });

  it('running join again changes nothing', async () => {
    const before = await gitIn(world.remote, 'rev-parse', 'main');
    const again = await cli(world.riya, 'join');
    expect(again.stdout).toContain("You're already linked as riya (Riya). Nothing to change.");
    expect(again.stdout).toContain('Next: npx stayinlane start T-001');
    expect(await gitIn(world.remote, 'rev-parse', 'main')).toBe(before);

    const wrongPerson = await runCli(world.riya, 'join', 'arjun');
    expect(wrongPerson.code).toBe(1);
    expect(wrongPerson.stderr).toContain('is already linked to riya');
  });

  it('someone the leader forgot can add themselves with join --new', async () => {
    const meera = path.join(world.dir, 'meera');
    await gitIn(world.dir, 'clone', '-q', world.remote, meera);
    await setIdentity(meera, { name: 'Meera Iyer', email: 'Meera@Example.com' });

    // No id and nobody at the keyboard to ask: explain what to run instead.
    const noId = await runCli(meera, 'join');
    expect(noId.code).toBe(2);
    expect(noId.stderr).toContain('Error: which team member are you?');
    expect(noId.stderr).toContain('Fix: npx stayinlane join --new --name "Your Name"');

    const joined = await cli(meera, 'join', '--new', '--name', 'Meera Iyer');
    expect(joined.stdout).toContain("Welcome, Meera Iyer! You're on the team as meera-iyer.");
    expect(joined.stdout).toContain('Your lanes: none yet. Ask Shaurya to add you to one.');
    expect(await gitIn(world.remote, 'show', 'main:.team/members/meera-iyer.yml')).toBe(
      'name: Meera Iyer\nrole: member\nemails: [meera@example.com]',
    );
  });

  it("teammates can't do the leader's jobs", async () => {
    const result = await runCli(world.riya, 'task', 'new', 'Sneaky task', '--lane', 'auth');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Error: only team leaders can add tasks.');
    expect(result.stderr).toContain('Fix: ask Shaurya to do it');
  });

  it('teammates get the setup with a normal git pull, and generated files match everywhere', async () => {
    for (const clone of [world.riya, world.arjun]) {
      await gitIn(clone, 'pull', '-q');
    }
    for (const clone of [world.leader, world.riya, world.arjun]) {
      await cli(clone, 'generate', '--check');
    }
  });

  it('teammates claim tasks with start, on task branches', async () => {
    const riya = await cli(world.riya, 'start', 'T-001');
    expect(riya.stdout).toContain('Started T-001 Login page on branch lanes/T-001-login-page.');
    expect(riya.stdout).toContain(
      'Your teammates can see your claim (pushed lanes/T-001-login-page).',
    );
    expect(riya.stdout).toContain('(your files: src/auth/**)');
    expect(await gitIn(world.riya, 'branch', '--show-current')).toBe('lanes/T-001-login-page');

    // The claim is a commit of only the task file, on the task branch. Main is untouched.
    const claimed = 'lanes/T-001-login-page:.team/tasks/T-001-login-page.md';
    expect(await gitIn(world.remote, 'show', claimed)).toContain('status: in-progress');
    expect(await gitIn(world.remote, 'show', 'main:.team/tasks/T-001-login-page.md')).toContain(
      'status: todo',
    );
    expect(
      await gitIn(world.remote, 'log', '-1', '--format=%s %an', 'lanes/T-001-login-page'),
    ).toBe('T-001: start Riya');

    // Arjun types the id loosely, and on his autocrlf=true clone nothing is left uncommitted.
    const arjun = await cli(world.arjun, 'start', '2');
    expect(arjun.stdout).toContain('Started T-002 Navbar on branch lanes/T-002-navbar.');
    expect(await gitIn(world.arjun, 'status', '--porcelain')).toBe('');
  });

  it("start won't take someone else's task", async () => {
    // start fetches first, so Arjun sees Riya's claim even though he never pulled her branch.
    const claimed = await runCli(world.arjun, 'start', 'T-001');
    expect(claimed.code).toBe(1);
    expect(claimed.stderr).toContain('Error: T-001 is in progress by Riya.');
    expect(claimed.stderr).toContain('ask your leader to assign it to you');

    const assigned = await runCli(world.arjun, 'start', 'T-003');
    expect(assigned.code).toBe(1);
    expect(assigned.stderr).toContain('Error: T-003 is assigned to Riya.');
    // Arjun is still on his own branch.
    expect(await gitIn(world.arjun, 'branch', '--show-current')).toBe('lanes/T-002-navbar');
  });

  it('running start again just switches back to the branch', async () => {
    await gitIn(world.riya, 'switch', '-q', 'main');
    const again = await cli(world.riya, 'start', 'T-001');
    expect(again.stdout).toContain(
      'T-001 Login page is already yours. Switched to lanes/T-001-login-page.',
    );
    expect(await gitIn(world.riya, 'branch', '--show-current')).toBe('lanes/T-001-login-page');
    // No second claim commit.
    expect(await gitIn(world.riya, 'log', '-1', '--format=%s')).toBe('T-001: start');
  });

  it('brief gives each person their own context, within budget', async () => {
    const riya = await cli(world.riya, 'brief');
    expect(riya.stdout).toContain(
      'You: Riya (riya) | lanes: auth | branch: lanes/T-001-login-page',
    );
    expect(riya.stdout).toContain('Task T-001 Login page [in-progress]');
    expect(riya.stdout).toContain('  Goal: Email + password login form.');
    expect(riya.stdout).toContain('Lane notes: src/auth/AGENTS.md');
    // Riya's last start fetched, so she sees Arjun's claim.
    expect(riya.stdout).toContain('Teammates (as of last fetch: just now;');
    expect(riya.stdout).toContain('Arjun T-002 Navbar [in-progress]');
    expect(estimateTokens(riya.stdout)).toBeLessThanOrEqual(DEFAULT_BUDGETS.brief);

    const arjun = JSON.parse((await cli(world.arjun, 'brief', '--json')).stdout) as {
      current: { id: string } | null;
      teammates: { name: string; task: { id: string } }[];
    };
    expect(arjun.current?.id).toBe('T-002');
    expect(arjun.teammates.map((mate) => `${mate.name} ${mate.task.id}`)).toEqual(['Riya T-001']);
  });

  it('status shows the board, as fresh as the last fetch', async () => {
    // The leader hasn't fetched since the teammates started, and status says how old its data is.
    const before = await cli(world.leader, 'status');
    expect(before.stdout).toContain('In progress: none');

    await gitIn(world.leader, 'fetch', '-q');
    const after = await cli(world.leader, 'status');
    expect(after.stdout).toContain('Campus Eats (as of last fetch: just now;');
    expect(after.stdout).toMatch(
      /In progress \(2\)\n {2}T-001 +Login page +auth +riya\n {2}T-002 +Navbar/,
    );
    expect(after.stdout).toMatch(/To do \(1\)\n {2}T-003 +Footer +ui +riya/);
  });
});
