// The team simulation: three teammates, one shared remote, the real CLI.
// This is the test that proves collaboration actually works (docs/BRIEF.md
// section 10). It grows as each command is built.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runCli } from './helpers/sandbox.js';
import { createWorld, type World } from './helpers/team-world.js';

let world: World;

beforeAll(async () => {
  world = await createWorld();
});

afterAll(async () => {
  await world.cleanup();
});

describe('team simulation', () => {
  it('every teammate can run the CLI in their own clone', async () => {
    for (const clone of [world.leader, world.riya, world.arjun]) {
      const result = await runCli(clone, '--version');
      expect(result.code).toBe(0);
    }
  });
});
