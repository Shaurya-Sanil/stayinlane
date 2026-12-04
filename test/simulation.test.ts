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

  it('teammates get the setup with a normal git pull, and generated files match everywhere', async () => {
    for (const clone of [world.riya, world.arjun]) {
      await gitIn(clone, 'pull', '-q');
    }
    for (const clone of [world.leader, world.riya, world.arjun]) {
      await cli(clone, 'generate', '--check');
    }
  });
});
