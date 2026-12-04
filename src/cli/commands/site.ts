// stayinlane site [--out <folder>]

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { openRepo } from '../../core/repo.js';
import { SITE_MARKER, exportSite } from '../../site/export.js';
import { parseOrExplain } from '../args.js';
import { say, warn } from '../output.js';

export const usage = `Usage: stayinlane site [--out <folder>]

Writes your team's board as a read-only website (the board and the team, no
buttons, no emails) into a folder, for GitHub Pages or any static host.
It leaves a ${SITE_MARKER} file in the folder, and won't write into a folder
that has other files and no such file, so it never overwrites your work.
  --out  the folder to write (default _site)`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({ args, options: { out: { type: 'string' } }, allowPositionals: true, strict: true }),
  );
  if (positionals.length > 0) {
    throw new UsageError('site takes no arguments, only --out.', 'stayinlane site --out _site');
  }
  const out = values.out ?? '_site';

  const { snapshot, files, notIgnored } = await exportSite(await openRepo(cwd), { out, cwd });
  const folder = out.replace(/[\\/]+$/, '');
  const tasks = snapshot.tasks.length;
  say(
    `Wrote the board for ${snapshot.project} to ${folder}/ ` +
      `(${files.length} files, ${tasks} task${tasks === 1 ? '' : 's'}).`,
  );
  say("It's a snapshot: run site again to update it.");
  say(
    'Publish the folder with GitHub Pages or any static host. To look at the same pages ' +
      `here, run: ${snapshot.command} ui`,
  );
  if (notIgnored !== null) {
    // It's build output: committed, it would go stale; uncommitted, done waits for it.
    warn(
      `${notIgnored} is inside your repo, so git sees it as new files (and done would wait for them).`,
      `add the line "${notIgnored}" to .gitignore`,
    );
  }
  snapshot.warnings.forEach((warning) => warn(warning));
}
