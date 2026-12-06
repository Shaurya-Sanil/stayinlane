// stayonlane invite: the message to send your group so everyone can join.

import { parseArgs } from 'node:util';
import { buildInvite, type Invite } from '../../core/invite.js';
import { openRepo, remoteUrl, workingTree } from '../../core/repo.js';
import { loadTeam } from '../../core/team.js';
import { parseOrExplain } from '../args.js';
import { say, warn } from '../output.js';

export const usage = `Usage: stayonlane invite

Prints the message to send your group (in a chat or an email): how to install
what they need, get the repo and join. On GitHub it also links the page where
you give them access. Read-only: it changes nothing.`;

export async function run(args: string[], cwd: string): Promise<void> {
  parseOrExplain(usage, () => parseArgs({ args, options: {}, strict: true }));
  const repo = await openRepo(cwd);
  const { config } = await loadTeam(workingTree(repo));
  const invite = buildInvite({
    project: config.project,
    command: config.settings.command,
    remoteUrl: await remoteUrl(repo, config.settings.remote),
  });
  printInvite(invite);
}

/** The invite as `init`, `plan apply` and `invite` print it. */
export function printInvite(invite: Invite): void {
  if (invite.cloneUrl === null) {
    warn(
      "this repo isn't online yet, so your group can't get it.",
      'make an empty repo on GitHub, then: git remote add origin <its URL> && git push -u origin HEAD',
    );
  }
  if (invite.accessUrl !== null) {
    say(`First give each teammate access on GitHub ("Add people"): ${invite.accessUrl}`);
  }
  say('Send this to your group:');
  say();
  invite.message.split('\n').forEach((line) => say(line));
  say();
}
