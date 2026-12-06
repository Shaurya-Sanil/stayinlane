// stayonlane generate: rewrites AGENTS.md, AI tool files, .gitattributes and GitHub files
// from .team/ (after someone edits .team/ by hand). Doesn't commit.

import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { LanesError } from '../../core/errors.js';
import { findMarkedFiles, generateFiles } from '../../core/generate.js';
import { toDiskPath } from '../../core/paths.js';
import { openRepo, workingTree } from '../../core/repo.js';
import { loadTeam } from '../../core/team.js';
import { parseOrExplain } from '../args.js';
import { say } from '../output.js';

export const usage = `Usage: stayonlane generate [--check]

Rewrites the generated files (AGENTS.md, CLAUDE.md pointers, Antigravity rules,
.gitattributes, CODEOWNERS, the pull request template) from .team/. Run it
after editing .team/ by hand. It doesn't commit.
With --check it changes nothing and fails if any generated file is out of date.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { values } = parseOrExplain(usage, () =>
    parseArgs({ args, options: { check: { type: 'boolean' } }, strict: true }),
  );

  const repo = await openRepo(cwd);
  const source = workingTree(repo);
  const team = await loadTeam(source);
  const changes = await generateFiles(team, source, await findMarkedFiles(repo, null));
  const changed = [...changes.keys()].sort();

  if (values.check === true) {
    if (changed.length > 0) {
      throw new LanesError(
        `${changed.length} generated file(s) are out of date: ${changed.join(', ')}.`,
        `${team.config.settings.command} generate`,
      );
    }
    say('Generated files are up to date.');
    return;
  }

  if (changed.length === 0) {
    say('Generated files are already up to date.');
    return;
  }
  for (const [file, content] of changes) {
    const diskPath = toDiskPath(repo.root, file);
    if (content === null) {
      await rm(diskPath, { force: true });
    } else {
      await mkdir(path.dirname(diskPath), { recursive: true });
      await writeFile(diskPath, content);
    }
  }
  const removed = changed.filter((file) => changes.get(file) === null);
  const updated = changed.filter((file) => changes.get(file) !== null);
  if (updated.length > 0) {
    say(`Updated: ${updated.join(', ')}`);
  }
  if (removed.length > 0) {
    // A lane or tool went away, so its generated file did too.
    say(`Removed: ${removed.join(', ')}`);
  }
  say(`Next: commit them with your .team/ change: git add -A && git commit -m "team: update"`);
}
