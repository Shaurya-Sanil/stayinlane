// Helpers shared by the operations (init, task new, join, ...).

import { findMarkedFiles, generateFiles } from '../generate.js';
import { LanesError } from '../errors.js';
import { gitValue } from '../git.js';
import { gitEmail, missingEmailError, resolveMe } from '../identity.js';
import { listRefs, workingTree, type Repo } from '../repo.js';
import type { ChangeSet, MainTarget } from '../team-commit.js';
import { leaders, loadTeam, type Member, type Settings, type Team } from '../team.js';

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
