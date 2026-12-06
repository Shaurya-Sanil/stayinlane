// Who is running this command? We never ask: git already knows the user's
// email (`git config user.email`), and member files list each person's
// emails. See docs/SPEC.md section 4.

import { LanesError } from './errors.js';
import { gitValue } from './git.js';
import type { Repo } from './repo.js';
import type { Member, Team } from './team.js';

/** The user's git email in lowercase, or null if git doesn't have one. */
export async function gitEmail(repo: Repo): Promise<string | null> {
  const email = await gitValue(repo.root, ['config', '--get', 'user.email'], {
    allowFailure: true,
  });
  return email === '' ? null : email.toLowerCase();
}

export function missingEmailError(): LanesError {
  return new LanesError(
    "git doesn't know your email yet.",
    'git config --global user.email "you@example.com"   (use the email you use on GitHub)',
  );
}

/** Finds the member with this email, or explains exactly what to do. */
export function resolveMe(team: Team, email: string | null): Member {
  if (email === null) {
    throw missingEmailError();
  }
  const member = team.members.find((candidate) => candidate.emails.includes(email));
  if (!member) {
    throw new LanesError(
      `your git email (${email}) isn't linked to a team member.`,
      'npx stayonlane join',
    );
  }
  return member;
}

/** Before committing: git needs both a name and an email, or the commit fails with a cryptic error. */
export async function requireCommitIdentity(repo: Repo): Promise<void> {
  if ((await gitEmail(repo)) === null) {
    throw missingEmailError();
  }
  const name = await gitValue(repo.root, ['config', '--get', 'user.name'], { allowFailure: true });
  if (name === '') {
    throw new LanesError(
      "git doesn't know your name yet.",
      'git config --global user.name "Your Name"',
    );
  }
}
