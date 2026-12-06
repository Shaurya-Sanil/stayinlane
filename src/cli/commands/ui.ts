// stayonlane ui [--port <number>] [--no-open]

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { openRepo } from '../../core/repo.js';
import { loadSnapshot } from '../../core/snapshot.js';
import { openBrowser } from '../../ui/open-browser.js';
import { DEFAULT_PORT, startUiServer } from '../../ui/server.js';
import { parseOrExplain } from '../args.js';
import { thisCli } from './hooks.js';
import { say } from '../output.js';

export const usage = `Usage: stayonlane ui [--port <number>] [--no-open]

Opens your team's board in your browser. Its buttons (new task, assign, start,
done, sync...) do what the same commands do here, and show you the command.
The page is served by this computer only (http://127.0.0.1) and stops when you
press Ctrl+C.
  --port     the port to use (default ${DEFAULT_PORT}; 0 = any free port)
  --no-open  print the address without opening a browser`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: { port: { type: 'string' }, 'no-open': { type: 'boolean' } },
      strict: true,
    }),
  );
  const port = values.port === undefined ? DEFAULT_PORT : parsePort(values.port);

  // Read the team once here, so problems (no .team/, not a git repo) show up
  // in the terminal with their fix, not as a broken page.
  const repo = await openRepo(cwd);
  const snapshot = await loadSnapshot(repo, 'local');
  const server = await startUiServer({
    cwd: repo.root,
    port,
    // Only the default port may be swapped for a free one; a port you chose is a promise.
    fallbackToFreePort: values.port === undefined,
    // Joining from the page installs the lane check, which runs this same script.
    cliPath: thisCli(),
  });

  say(`stayonlane UI for ${snapshot.project}: ${server.url}`);
  say('It runs on this computer only. Press Ctrl+C to stop it.');
  if (!values['no-open']) {
    openBrowser(server.url);
  }

  await untilStopped();
  await server.close();
  say('Stopped.');
}

function parsePort(text: string): number {
  const port = Number(text);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new UsageError(
      `"${text}" isn't a port number (0 to 65535).`,
      `stayonlane ui --port ${DEFAULT_PORT}`,
    );
  }
  return port;
}

/** Resolves when you press Ctrl+C (SIGINT) or the system asks us to stop. */
function untilStopped(): Promise<void> {
  return new Promise((resolve) => {
    process.once('SIGINT', () => resolve());
    process.once('SIGTERM', () => resolve());
  });
}
