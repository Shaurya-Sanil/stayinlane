// The leader's prototype commands (docs/SPEC.md section 16): start a round,
// where each person's AI prototypes their own part in their own style, and
// pick the direction the whole team then follows. Each is one team change.

import { LanesError } from '../errors.js';
import { ARCHIVE_DIR, TASKS_DIR } from '../paths.js';
import {
  PROTOTYPE_PAGE,
  parseRound,
  prototypeFolder,
  prototypeTaskBody,
  roundFile,
  serializeRound,
  type Round,
} from '../prototypes.js';
import type { Repo } from '../repo.js';
import { commitTeamChange, type ChangeSet } from '../team-commit.js';
import { displayName, findMember, lanesOf, loadTeam, type Team } from '../team.js';
import { parseTask, taskIdFromName } from '../tasks.js';
import { slugify } from '../text.js';
import { addTask, taskIdsOnBranches, type LeaderResult } from './leader.js';
import { loadTeamAndMe, mainTarget, requireLeader } from './shared.js';

/** Room for "Prototype: " in front, within a task title's 80 characters. */
const MAX_TITLE = 60;
/** The brief goes into every prototype task's Goal, which brief shows: keep it short. */
const MAX_BRIEF = 300;
const MAX_WHY = 200;

// ---------------------------------------------------------------------------
// prototype new

export interface NewRoundOptions {
  title: string;
  /** What to try, in a sentence or two. */
  brief?: string;
  /** Who makes one; by default everyone who owns a lane. */
  members?: string[];
}

export interface NewRoundResult extends LeaderResult {
  round: Round;
  file: string;
  /** One prototype task per member, in the round's order. */
  tasks: { id: string; member: string; lane: string }[];
  team: Team;
}

export async function newRound(
  repo: Repo,
  options: NewRoundOptions,
  now = new Date(),
): Promise<NewRoundResult> {
  const { team, me } = await loadTeamAndMe(repo);
  requireLeader(team, me, 'start prototype rounds');
  const title = options.title.trim();
  if (title === '' || title.length > MAX_TITLE) {
    throw new LanesError(
      `a round title should be 1-${MAX_TITLE} characters.`,
      'use a short title, e.g. "First look"',
    );
  }
  const brief = options.brief?.trim() ?? '';
  if (brief.length > MAX_BRIEF) {
    throw new LanesError(
      `the brief is ${brief.length} characters; keep it to ${MAX_BRIEF}, because every prototype task carries it.`,
      'say what to try in a sentence or two',
    );
  }
  const slug = slugify(title, 30, 'round');
  const members =
    options.members ?? team.members.filter((m) => lanesOf(team, m.id).length > 0).map((m) => m.id);
  const warnings: string[] = [];
  const branchIds = await taskIdsOnBranches(repo, team);
  const round: Round = { slug, title, members, brief, started: now.toISOString() };
  let tasks: NewRoundResult['tasks'] = [];

  const outcome = await commitTeamChange(repo, mainTarget(team.config.settings), {
    message: `team: start prototype round ${title}`,
    slug: `prototype-${slug}`,
    async apply(files) {
      warnings.length = 0;
      tasks = [];
      const current = await loadTeam(files);
      if ((await files.read(roundFile(slug))) !== null) {
        throw new LanesError(
          `there's already a prototype round called "${slug}".`,
          'give the new round another title',
        );
      }
      requireRoundMembers(current, members);
      files.write(roundFile(slug), serializeRound(round));
      for (const member of members) {
        const lanes = lanesOf(current, member).map((lane) => lane.id);
        const lane = lanes[0] ?? '';
        const created = await addTask(
          files,
          branchIds,
          {
            title: `Prototype: ${title}`,
            lane,
            owner: member,
            prototype: slug,
            body: prototypeTaskBody(round, member, lanes.join(', ')),
          },
          warnings,
        );
        tasks.push({ id: created.id, member, lane });
      }
    },
  });
  return { outcome, warnings, round, file: roundFile(slug), tasks, team };
}

/** Everyone in a round must be on the team and own a lane: their prototype is of their part. */
function requireRoundMembers(team: Team, members: string[]): void {
  if (members.length === 0) {
    throw new LanesError(
      'nobody owns a lane yet, so there is no part to prototype.',
      `add lanes first: ${team.config.settings.command} lane add <id> --paths "src/x/**" --owner <member>`,
    );
  }
  for (const id of members) {
    if (!findMember(team, id)) {
      throw new LanesError(
        `"${id}" isn't a team member.`,
        `list members from ${team.members.map((member) => member.id).join(', ')} after --for`,
      );
    }
    if (lanesOf(team, id).length === 0) {
      throw new LanesError(
        `${displayName(team, id)} doesn't own a lane, so they have no part to prototype.`,
        `leave them out of --for, or give them a lane in .team/team.yml first`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// prototype pick

export interface PickOptions {
  slug: string;
  member: string;
  why: string;
}

export interface PickResult extends LeaderResult {
  team: Team;
}

export async function pickPrototype(repo: Repo, options: PickOptions): Promise<PickResult> {
  const { team, me } = await loadTeamAndMe(repo);
  requireLeader(team, me, 'pick a direction');
  const why = options.why.trim();
  if (why === '' || why.length > MAX_WHY) {
    throw new LanesError(
      `say why in 1-${MAX_WHY} characters: every AI reads it, to know what to keep.`,
      `${team.config.settings.command} prototype pick ${options.slug} ${options.member} --why "<what makes it the one>"`,
    );
  }
  const command = team.config.settings.command;

  const outcome = await commitTeamChange(repo, mainTarget(team.config.settings), {
    message: `team: pick ${options.member}'s prototype for ${options.slug}`,
    slug: `pick-${options.slug}`,
    async apply(files) {
      const round = await readRound(files, options.slug, command);
      const current = await loadTeam(files);
      if (!round.members.includes(options.member)) {
        throw new LanesError(
          `${options.member} isn't in the round "${round.title}".`,
          `pick one of: ${round.members.join(', ')}`,
        );
      }
      // Only a merged prototype can be the direction: the AIs read it from main.
      const page = `${prototypeFolder(round.slug, options.member)}/${PROTOTYPE_PAGE}`;
      if ((await files.read(page)) === null) {
        const taskId = await prototypeTaskId(files, round.slug, options.member);
        throw new LanesError(
          `${displayName(current, options.member)}'s prototype isn't on main yet (no ${page}).`,
          `merge their pull request first${taskId === null ? '' : ` (${taskId})`}, then pick again`,
        );
      }
      files.write(roundFile(round.slug), serializeRound({ ...round, picked: options.member, why }));
    },
  });
  return { outcome, warnings: [], team };
}

async function readRound(files: ChangeSet, slug: string, command: string): Promise<Round> {
  const text = await files.read(roundFile(slug));
  if (text === null) {
    throw new LanesError(
      `there's no prototype round "${slug}".`,
      `${command} prototypes   (to see the rounds)`,
    );
  }
  return parseRound(text, roundFile(slug));
}

/** The member's task for a round, open or archived, for a helpful fix line. */
async function prototypeTaskId(
  files: ChangeSet,
  slug: string,
  member: string,
): Promise<string | null> {
  for (const dir of [TASKS_DIR, ARCHIVE_DIR]) {
    for (const name of await files.list(dir)) {
      if (!name.endsWith('.md') || taskIdFromName(name) === null) {
        continue;
      }
      const text = await files.read(`${dir}/${name}`);
      const task = text === null ? null : parseTask(text, `${dir}/${name}`);
      if (task?.prototype === slug && task.owner === member) {
        return task.id;
      }
    }
  }
  return null;
}
