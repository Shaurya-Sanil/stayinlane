// Helpers shared by the operations (init, task new, join, ...).

import { findMarkedFiles, generateFiles } from '../generate.js';
import { LanesError } from '../errors.js';
import { gitValue, readBlobs } from '../git.js';
import { gitEmail, missingEmailError, resolveMe } from '../identity.js';
import { TASKS_DIR, TEAM_FILE } from '../paths.js';
import { atCommit, listRefs, remoteUrl, workingTree, type Repo } from '../repo.js';
import { chooseBase, fetchMain, type ChangeSet, type MainTarget } from '../team-commit.js';
import { parseTask, taskNumber, type Task } from '../tasks.js';
import {
  DEFAULT_SETTINGS,
  leaders,
  loadTeam,
  parseTeamConfig,
  type FileSource,
  type Member,
  type Settings,
  type Team,
} from '../team.js';

/** Recomputes the generated files (AGENTS.md, pointers...) inside a team change. */
export async function regenerate(repo: Repo, files: ChangeSet): Promise<void> {
  const team = await loadTeam(files);
  const marked = files.baseRev === null ? [] : await findMarkedFiles(repo, files.baseRev);
  for (const [file, content] of await generateFiles(team, files, marked)) {
    if (content === null) {
      files.remove(file);
    } else {
      files.write(file, content);
    }
  }
}

export function mainTarget(settings: Settings): MainTarget {
  return { remote: settings.remote, branch: settings.mainBranch };
}

/** The team and the person running the command, read from the working copy. */
export async function loadTeamAndMe(repo: Repo): Promise<{ team: Team; me: Member }> {
  const team = await loadTeam(workingTree(repo));
  const me = resolveMe(team, await gitEmail(repo));
  return { team, me };
}

/** Throws unless `me` is a leader, naming who to ask instead. */
export function requireLeader(team: Team, me: Member, action: string): void {
  if (me.role === 'leader') {
    return;
  }
  const names = leaders(team).map((leader) => leader.name);
  throw new LanesError(
    `only team leaders can ${action}.`,
    names.length > 0
      ? `ask ${names.join(' or ')} to do it`
      : 'set "role: leader" in your file in .team/members/ if you lead this team',
  );
}

/** The user's git email, or a friendly error if git doesn't have one. */
export async function requireEmail(repo: Repo): Promise<string> {
  const email = await gitEmail(repo);
  if (email === null) {
    throw missingEmailError();
  }
  return email;
}

/**
 * Guesses the team's main branch: what the remote calls its default branch,
 * else a local "main" or "master", else the current branch.
 */
export async function detectMainBranch(repo: Repo, remote: string): Promise<string> {
  // After a clone, origin/HEAD points at the remote's default branch.
  const target = await gitValue(
    repo.root,
    ['symbolic-ref', '--quiet', '--short', `refs/remotes/${remote}/HEAD`],
    { allowFailure: true },
  );
  if (target.startsWith(`${remote}/`)) {
    return target.slice(remote.length + 1);
  }
  const local = await listRefs(repo, ['refs/heads/main', 'refs/heads/master']);
  for (const name of ['main', 'master']) {
    if (local.some((ref) => ref.name === `refs/heads/${name}`)) {
      return name;
    }
  }
  return repo.branch ?? 'main';
}

/** The team as main has it right now, plus where that came from. */
export interface FreshTeam {
  team: Team;
  /** The commit it was read from (the remote's main, or the local one when offline). */
  base: string | null;
  files: FileSource;
  /** Why we couldn't download the latest main, or null if we could. */
  offlineReason: string | null;
}

/**
 * Downloads the latest main and reads the team from it. A teammate's clone is
 * often older than their member file (the leader added them after they
 * cloned), so `join` reads this instead of the files on disk. Offline, it
 * falls back to the local main.
 */
export async function loadFreshTeam(repo: Repo): Promise<FreshTeam> {
  const target = await guessMainTarget(repo);
  let offlineReason: string | null = 'no remote';
  if ((await remoteUrl(repo, target.remote)) !== null) {
    const fetched = await fetchMain(repo, target);
    offlineReason = fetched.ok ? null : fetched.reason;
  }
  const base = await chooseBase(repo, target);
  const files = atCommit(repo, base);
  return { team: await loadTeam(files), base, files, offlineReason };
}

/** Where main lives: from team.yml on disk if there is one, else a good guess. */
async function guessMainTarget(repo: Repo): Promise<MainTarget> {
  const text = await workingTree(repo).read(TEAM_FILE);
  if (text !== null) {
    return mainTarget(parseTeamConfig(text).settings);
  }
  const remote = DEFAULT_SETTINGS.remote;
  return { remote, branch: await detectMainBranch(repo, remote) };
}

/** All task files in .team/tasks/ at a commit, read with one git process, sorted by id. */
export async function readTasksAt(repo: Repo, rev: string | null): Promise<Task[]> {
  if (rev === null) {
    return [];
  }
  const names = (await atCommit(repo, rev).list(TASKS_DIR)).filter((name) => name.endsWith('.md'));
  const paths = names.map((name) => `${TASKS_DIR}/${name}`);
  const blobs = await readBlobs(
    repo.root,
    paths.map((path) => `${rev}:${path}`),
  );
  const tasks: Task[] = [];
  for (const path of paths) {
    const text = blobs.get(`${rev}:${path}`);
    if (text !== null && text !== undefined) {
      tasks.push(parseTask(text, path));
    }
  }
  // By number, so T-1000 comes after T-999.
  return tasks.sort((a, b) => (taskNumber(a.id) ?? 0) - (taskNumber(b.id) ?? 0));
}
