// stayinlane plan: the leader describes the app and the group, and their own
// AI splits the work (docs/SPEC.md section 13). stayinlane asks the questions
// and writes the drafts; it never calls an AI itself.

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { startPlan, writePlanDraft, type PlanAnswers } from '../../core/ops/plan.js';
import { PLAN_FILE, PLAN_REQUEST_FILE } from '../../core/paths.js';
import type { PlanMember } from '../../core/plan.js';
import { openRepo } from '../../core/repo.js';
import type { Member, Team } from '../../core/team.js';
import { slugify } from '../../core/text.js';
import { ID_PATTERN } from '../../core/yaml-io.js';
import { parseOrExplain } from '../args.js';
import { say } from '../output.js';
import { ask, canAsk, confirm } from '../prompt.js';

export const usage = `Usage: stayinlane plan

Plan the work with your AI (leaders). It asks what you're building and who's
in your group, then writes ${PLAN_FILE} and ${PLAN_REQUEST_FILE}.
Your AI reads the request and fills in lanes and tasks; you check them and
apply them as one commit. Nothing is shared until you apply.`;

export async function run(args: string[], cwd: string): Promise<void> {
  const { positionals } = parseOrExplain(usage, () =>
    parseArgs({ args, options: {}, allowPositionals: true, strict: true }),
  );
  const [subcommand] = positionals;
  if (subcommand !== undefined) {
    throw new UsageError(`unknown subcommand "plan ${subcommand}".`, 'stayinlane plan --help');
  }
  await askAndWrite(cwd);
}

/** The questions, then the drafts. `init` calls this too, when the leader says yes. */
export async function askAndWrite(cwd: string): Promise<void> {
  const repo = await openRepo(cwd);
  const { team, me, draftExists } = await startPlan(repo);
  const command = team.config.settings.command;
  if (!canAsk()) {
    // An AI tool or a script can't answer questions; the leader has to.
    throw new UsageError(
      'plan asks you questions, so it needs a terminal.',
      `run "${command} plan" yourself in a terminal (or write ${PLAN_FILE} by hand: docs/SPEC.md section 13.3)`,
    );
  }
  if (draftExists && !(await confirm(`There's a plan in ${PLAN_FILE} already. Start over?`))) {
    say(`Kept your plan. Check it with: ${command} plan check`);
    return;
  }

  say(
    "Let's plan the work. Your AI will split it into lanes and tasks; you check it before anything is saved.",
  );
  say();
  const answers = await askPlanQuestions({ ask, say }, team, me);
  await writePlanDraft(repo, answers);

  say();
  const people = answers.members.length;
  say(
    `Wrote ${PLAN_FILE} (${people} ${people === 1 ? 'person' : 'people'}) and ${PLAN_REQUEST_FILE}.`,
  );
  say(`Next: tell your AI:  "Read ${PLAN_REQUEST_FILE} and do what it says."`);
  say(`Then: ${command} plan apply`);
}

/** How the questions reach the leader. Tests pass a script instead. */
export interface QuestionIo {
  ask(question: string, fallback?: string): Promise<string>;
  say(line?: string): void;
}

const WORK_EXAMPLES = 'e.g. frontend, backend, design, testing';
const MAX_WORK = 80;

/** The questions of docs/SPEC.md section 13.2, asked again until each answer is usable. */
export async function askPlanQuestions(
  io: QuestionIo,
  team: Team,
  me: Member,
): Promise<PlanAnswers> {
  let idea = '';
  while (idea === '') {
    idea = await io.ask('What are you building? (a sentence or two)');
  }

  // People already on the team (at least you, the leader).
  const members: PlanMember[] = [];
  for (const member of team.members) {
    const who = member.id === me.id ? `you, ${member.name}` : member.name;
    const work = await askWork(
      io,
      `What kind of work suits ${who}? (${WORK_EXAMPLES}; Enter to skip)`,
    );
    members.push({ id: member.id, name: member.name, ...(work !== '' && { work }) });
  }

  // New teammates, until the leader presses Enter at "Name".
  for (;;) {
    io.say('Add a teammate (press Enter when everyone is in)');
    const name = await io.ask('  Name');
    if (name === '') {
      return { idea, members };
    }
    const id = await askId(io, name, [
      ...team.members.map((m) => m.id),
      ...members.map((m) => m.id),
    ]);
    const github = await io.ask('  GitHub username (optional)');
    const work = await askWork(io, `  What kind of work suits ${name}? (optional)`);
    members.push({
      id,
      name,
      ...(github !== '' && { github }),
      ...(work !== '' && { work }),
    });
  }
}

async function askWork(io: QuestionIo, question: string): Promise<string> {
  for (;;) {
    const work = await io.ask(question);
    if (work.length <= MAX_WORK) {
      return work;
    }
    io.say(`  Please keep it under ${MAX_WORK} characters (that was ${work.length}).`);
  }
}

async function askId(io: QuestionIo, name: string, taken: string[]): Promise<string> {
  // The first name, e.g. "riya"; the whole name ("riya-sharma") if that's taken.
  const firstName = slugify(name.split(/\s+/)[0] ?? '', 20, '');
  const suggestion =
    [firstName, slugify(name, 20, '')].find((id) => id !== '' && !taken.includes(id)) ?? '';
  for (;;) {
    const id = await io.ask('  Member id', suggestion);
    if (!ID_PATTERN.test(id)) {
      io.say('  An id uses lowercase letters, digits and dashes, e.g. riya or riya-s.');
    } else if (taken.includes(id)) {
      io.say(`  "${id}" is taken; pick another.`);
    } else {
      return id;
    }
  }
}
