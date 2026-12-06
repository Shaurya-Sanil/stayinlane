// stayonlane start <task>

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { startTask, type StartResult } from '../../core/ops/start.js';
import { openRepo } from '../../core/repo.js';
import { parseOrExplain, requireArg } from '../args.js';
import { say, sayDone, warn } from '../output.js';

export const usage = `Usage: stayonlane start <task>      e.g. stayonlane start T-012

Claims a task and switches to its branch (lanes/<task>). The claim is pushed
so your teammates see it. If the task is already yours, it just switches.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { positionals } = parseOrExplain(usage, () =>
    parseArgs({ args, options: {}, allowPositionals: true, strict: true }),
  );
  if (positionals.length > 1) {
    throw new UsageError('start takes one task id.', 'stayonlane start T-012');
  }
  const taskId = requireArg(positionals[0], 'the task id', usage);

  const result = await startTask(await openRepo(cwd), taskId);
  sayDone(headline(result));
  if (result.carriedChanges) {
    say(`Your uncommitted changes came along to ${result.branch}.`);
  }
  reportPush(result);

  const { command } = result.settings;
  const files = result.lanePaths.length > 0 ? ` (your files: ${result.lanePaths.join(', ')})` : '';
  say();
  say(`Next: build it${files}. Commit as "${result.task.id}: <what you did>".`);
  say(`Your AI gets the details from AGENTS.md and: ${command} brief`);
  say(`Then: ${command} done   (when it's finished)`);
  result.warnings.forEach((warning) => warn(warning));
}

function headline({ kind, task, branch }: StartResult): string {
  const name = `${task.id} ${task.title}`;
  switch (kind) {
    case 'started':
      return `Started ${name} on branch ${branch}.`;
    case 'taken-over':
      return `Took over ${name} (your leader assigned it to you) on branch ${branch}.`;
    case 'switched':
      return `${name} is already yours. Switched to ${branch}.`;
    case 'already-on-it':
      return `You're already on ${branch} (${name}).`;
  }
}

function reportPush({ push, branch, settings }: StartResult): void {
  if (push === null) {
    return;
  }
  if (push.ok) {
    say(`Your teammates can see your claim (pushed ${branch}).`);
    return;
  }
  warn(
    `your claim is saved on this computer only: ${push.reason}.`,
    push.reason === 'no remote'
      ? `git remote add origin <your GitHub repo URL>, then: git push -u origin ${branch}`
      : `git push -u ${settings.remote} ${branch}   (once you're online)`,
  );
}
