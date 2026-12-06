#!/usr/bin/env node
// Entry point of the `stayonlane` command.
//
// Why this file is tiny and has no `import` statements at the top:
// Node loads every static import *before* running a single line here.
// If the rest of the CLI used a feature an old Node doesn't have, it would
// crash with a confusing stack trace before we could explain anything.
// So we check the Node version first, and only then load the real CLI
// with import(), which runs at that moment instead of up front.

import('./node-version.js')
  .then(async ({ isNodeSupported, nodeVersionError }) => {
    const current = process.versions.node;
    if (!isNodeSupported(current)) {
      process.stderr.write(nodeVersionError(current));
      process.exitCode = 1;
      return;
    }
    const { run } = await import('./run.js');
    process.exitCode = await run(process.argv.slice(2));
  })
  .catch((error: unknown) => {
    // Should never happen. If it does, show the real cause rather than hide it.
    process.stderr.write(`Error: stayonlane failed to start: ${String(error)}\n`);
    process.stderr.write('Fix: reinstall stayonlane (or run `npm run build` in its repo).\n');
    process.exitCode = 1;
  });
