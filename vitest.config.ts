import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Runs before every test file: isolates git from this computer's settings.
    setupFiles: ['test/helpers/setup.ts'],
    // Tests that run real git commands are slow, especially on Windows, where
    // starting a process is expensive. These limits only catch a test that
    // hangs; a busy machine (or CI runner) needs room above the usual time.
    testTimeout: 180_000,
    hookTimeout: 180_000,
    // Each test file starts many git and node processes of its own. Running too
    // many files at once makes all of them slower (on an 18-thread laptop the
    // default ran 17 at a time and setups timed out), so we cap it at 6.
    maxWorkers: Math.max(1, Math.min(6, availableParallelism() - 1)),
  },
});
