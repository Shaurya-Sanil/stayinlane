// `stayonlane join`: a teammate links their git email to their member file
// (docs/SPEC.md sections 4 and 6.1). After that, every command knows who
// they are without asking. Running it again changes nothing.

import { isSeq } from 'yaml';
import { LanesError, UsageError } from '../errors.js';
import { memberFile } from '../paths.js';
import { workingTree, type Repo } from '../repo.js';
import { commitTeamChange, type TeamChangeOutcome } from '../team-commit.js';
import {
  checkMemberId,
  findMember,
  lanesOf,
  leaders,
  loadTeam,
  parseMember,
  type Lane,
  type Member,
  type Team,
} from '../team.js';
import { loadBoard, type BoardTask } from '../board.js';
import { slugify } from '../text.js';
import { editYaml, inlineListsNode, stringifyYaml } from '../yaml-io.js';
import { loadFreshTeam, mainTarget, requireEmail, type FreshTeam } from './shared.js';

export interface JoinOptions {
  /** The member to link to, e.g. "riya" (`join riya`). With newMember: the new id. */
  memberId?: string;
  /** Create your own member file instead (`join --new --name "..."`). */
  newMember?: { name: string; github?: string };
  /** Asks the person which member they are, when memberId isn't given. */
  choose?: (members: Member[]) => Promise<MemberChoice>;
}

/** A member's id, or the name of someone who isn't on the list yet (they're added). */
export type MemberChoice = string | { name: string };

export interface JoinResult {
  /** already-linked = nothing to do; linked = email added; created = new member file. */
  kind: 'already-linked' | 'linked' | 'created';
  member: Member;
  email: string;
  /** Where the change went; null when nothing had to change. */
  outcome: TeamChangeOutcome | null;
  welcome: Welcome;
  warnings: string[];
}

/** What a new teammate needs to know to get going. */
export interface Welcome {
  lanes: Lane[];
  /** Their tasks that aren't done yet. */
  myTasks: BoardTask[];
  /** Tasks in their lanes that nobody has taken yet. */
  unclaimed: BoardTask[];
  /** The other leaders (a leader never asks themselves for a task). */
  leaders: Member[];
  /** True if this member leads: they add tasks instead of asking for one. */
  isLeader: boolean;
  /** How to run stayonlane in this team, e.g. "npx stayonlane". */
  command: string;
}

export async function joinTeam(repo: Repo, options: JoinOptions): Promise<JoinResult> {
  const email = await requireEmail(repo);
  const fresh = await loadFreshTeam(repo);
  const { team } = fresh;
  const command = team.config.settings.command;

  const linked = team.members.find((member) => member.emails.includes(email));
  if (linked) {
    if (options.newMember || (options.memberId !== undefined && options.memberId !== linked.id)) {
      throw new LanesError(
        `your git email (${email}) is already linked to ${linked.id}.`,
        `if that's not you, remove the email from ${memberFile(linked.id)} first`,
      );
    }
    return finish(repo, fresh, { kind: 'already-linked', member: linked, email, outcome: null });
  }

  if (options.newMember) {
    const { member, outcome } = await createMember(repo, team, email, options);
    return finish(repo, fresh, { kind: 'created', member, email, outcome });
  }

  const choice = options.memberId ?? (await chooseMember(team, options, command));
  if (typeof choice !== 'string') {
    // "I'm not on the list": the same as `join --new --name "<their name>"`.
    const { member, outcome } = await createMember(repo, team, email, { newMember: choice });
    return finish(repo, fresh, { kind: 'created', member, email, outcome });
  }
  const memberId = choice;
  const member = findMember(team, memberId);
  if (!member) {
    throw noSuchMember(memberId, fresh);
  }
  const warnings: string[] = [];
  if (member.emails.length > 0) {
    warnings.push(
      `${member.name} already had an email linked, so yours is added as a second one. ` +
        `If you aren't ${member.name}, remove your email from ${memberFile(memberId)}.`,
    );
  }
  const outcome = await linkEmail(repo, team, memberId, email);
  const updated = { ...member, emails: [...member.emails, email] };
  return finish(repo, fresh, { kind: 'linked', member: updated, email, outcome }, warnings);
}

/**
 * The member you probably are: the one not yet joined whose name matches your
 * git name ("Riya Sharma"), or else whose first name does, if only one does.
 * Only a suggestion: `join` still asks, with this as the answer Enter gives.
 */
export function guessMember(members: Member[], gitName: string): Member | null {
  const simple = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');
  const name = simple(gitName);
  if (name === '') {
    return null;
  }
  const open = members.filter((member) => member.emails.length === 0);
  const exact = open.filter((member) => simple(member.name) === name);
  if (exact.length === 1) {
    return exact[0] ?? null;
  }
  const first = (text: string) => simple(text).split(' ')[0] ?? '';
  const byFirst = open.filter((member) => first(member.name) === first(name));
  return byFirst.length === 1 ? (byFirst[0] ?? null) : null;
}

/** No id given: let the person pick (if someone's at the keyboard), else explain how. */
async function chooseMember(
  team: Team,
  options: JoinOptions,
  command: string,
): Promise<MemberChoice> {
  // People who haven't linked an email yet are the likely answer, so they come first.
  const candidates = [...team.members].sort(
    (a, b) => Number(a.emails.length > 0) - Number(b.emails.length > 0),
  );
  if (options.choose && candidates.length > 0) {
    return options.choose(candidates);
  }
  const unlinked = candidates.filter((member) => member.emails.length === 0).map((m) => m.id);
  throw new UsageError(
    'which team member are you?',
    unlinked.length > 0
      ? `${command} join <your id>   (not linked yet: ${unlinked.join(', ')})`
      : `${command} join --new --name "Your Name"   (adds you to the team)`,
  );
}

/** Adds the email to the member's file, keeping any comments in it. */
async function linkEmail(
  repo: Repo,
  team: Team,
  memberId: string,
  email: string,
): Promise<TeamChangeOutcome> {
  const file = memberFile(memberId);
  return commitTeamChange(repo, mainTarget(team.config.settings), {
    message: `team: link ${memberId}'s email`,
    slug: `join-${memberId}`,
    async apply(files) {
      const text = await files.read(file);
      if (text === null) {
        throw new LanesError(
          `${file} was removed while you were joining.`,
          'ask your team leader what happened',
        );
      }
      if (parseMember(text, memberId).emails.includes(email)) {
        return; // Already there (e.g. join ran twice at once): nothing to do.
      }
      files.write(
        file,
        editYaml(text, file, (doc) => {
          const emails = doc.get('emails', true);
          if (isSeq(emails)) {
            emails.add(doc.createNode(email));
          } else {
            // Missing, or a single email written as plain text: make it a list.
            const before = parseMember(text, memberId).emails;
            doc.set('emails', inlineListsNode(doc, [...before, email]));
          }
        }),
      );
      // Make sure the result still makes sense (e.g. nobody else has this email).
      await loadTeam(files);
    },
  });
}

/** `join --new`: the person adds their own member file. */
async function createMember(
  repo: Repo,
  team: Team,
  email: string,
  options: JoinOptions,
): Promise<{ member: Member; outcome: TeamChangeOutcome }> {
  const name = options.newMember?.name.trim() ?? '';
  if (name === '') {
    throw new UsageError('missing your name.', 'add --name "Your Name"');
  }
  const id = checkMemberId(options.memberId ?? slugify(name, 20, 'member'));
  const github = options.newMember?.github;
  const command = team.config.settings.command;
  const taken = () =>
    new LanesError(
      `there's already a member called "${id}".`,
      `if that's you: ${command} join ${id}   (otherwise pick another id: ${command} join <id> --new --name "${name}")`,
    );
  if (findMember(team, id)) {
    throw taken();
  }

  const member: Member = { id, name, role: 'member', emails: [email] };
  if (github) {
    member.github = github;
  }
  const outcome = await commitTeamChange(repo, mainTarget(team.config.settings), {
    message: `team: ${id} joined`,
    slug: `join-${id}`,
    async apply(files) {
      const current = await loadTeam(files);
      if (findMember(current, id)) {
        throw taken();
      }
      files.write(
        memberFile(id),
        stringifyYaml({ name, role: 'member', emails: [email], github: github || undefined }),
      );
      await loadTeam(files); // Checks the email isn't someone else's by now.
    },
  });
  return { member, outcome };
}

function noSuchMember(memberId: string, fresh: FreshTeam): LanesError {
  const command = fresh.team.config.settings.command;
  if (fresh.offlineReason !== null && fresh.offlineReason !== 'no remote') {
    // Maybe the leader added them, but we couldn't download that.
    return new LanesError(
      `there's no member called "${memberId}" in your copy, and the latest couldn't be downloaded: ${fresh.offlineReason}.`,
      `check your internet connection, then run: ${command} join ${memberId}`,
    );
  }
  const names = leaders(fresh.team).map((leader) => leader.name);
  return new LanesError(
    `there's no member called "${memberId}".`,
    `ask ${names.join(' or ') || 'your team leader'} to add you, or add yourself: ${command} join --new --name "Your Name"`,
  );
}

/** Builds the result: the welcome text data, plus a check that this copy knows who you are. */
async function finish(
  repo: Repo,
  fresh: FreshTeam,
  result: Omit<JoinResult, 'welcome' | 'warnings'>,
  warnings: string[] = [],
): Promise<JoinResult> {
  const { team } = fresh;
  const { tasks } = await loadBoard(repo, team.config.settings);
  const lanes = lanesOf(team, result.member.id);
  const laneIds = new Set(lanes.map((lane) => lane.id));
  const welcome: Welcome = {
    lanes,
    myTasks: tasks.filter(
      (entry) => entry.task.owner === result.member.id && entry.state !== 'done',
    ),
    unclaimed: tasks.filter(
      (entry) =>
        entry.task.owner === undefined && entry.state === 'todo' && laneIds.has(entry.task.lane),
    ),
    leaders: leaders(team).filter((leader) => leader.id !== result.member.id),
    isLeader: result.member.role === 'leader',
    command: team.config.settings.command,
  };

  // Other commands read .team/ from the files on disk. If those are older
  // than main (say you're on another branch), they won't know you yet.
  if (result.outcome?.kind !== 'pull-request' && !(await diskKnows(repo, result.email))) {
    warnings.push(
      "the files on disk don't show your link yet, so other commands won't know you. " +
        `To update them: git switch ${team.config.settings.mainBranch} && git pull`,
    );
  }
  return { ...result, welcome, warnings };
}

async function diskKnows(repo: Repo, email: string): Promise<boolean> {
  try {
    const team = await loadTeam(workingTree(repo));
    return team.members.some((member) => member.emails.includes(email));
  } catch {
    return false;
  }
}
