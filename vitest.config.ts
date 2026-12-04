import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Runs before every test file: isolates git from this computer's settings.
    setupFiles: ['test/helpers/setup.ts'],
    // Tests that run real git commands are slower, especially on Windows.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
