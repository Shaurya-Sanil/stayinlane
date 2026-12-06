// The invite: the one message a leader sends the group so everyone can join
// (docs/SPEC.md section 6.4). Pure functions: the caller reads the remote URL.

// The one place the minimum Node version lives. That file has no imports of its
// own (main.ts checks the version before loading anything), so using it here is safe.
import { MIN_NODE_VERSION } from '../cli/node-version.js';
import { githubRepoPath } from './github.js';

export interface Invite {
  /** The message to send, ready to paste into a chat. Plain ASCII. */
  message: string;
  /** What teammates clone, or null when the repo has no remote yet. */
  cloneUrl: string | null;
  /** GitHub's page where the repo's owner gives people access, or null for other hosts. */
  accessUrl: string | null;
}

export interface InviteInput {
  project: string;
  /** How to run stayonlane in this team, e.g. "npx stayonlane". */
  command: string;
  /** The remote's URL as git has it (may hold a password or token), or null. */
  remoteUrl: string | null;
}

export function buildInvite({ project, command, remoteUrl }: InviteInput): Invite {
  const cloneUrl = remoteUrl === null ? null : cloneLink(remoteUrl);
  const repoPath = remoteUrl === null ? null : githubRepoPath(remoteUrl);
  return {
    message: inviteMessage(project, command, cloneUrl),
    cloneUrl,
    accessUrl: repoPath === null ? null : `https://github.com/${repoPath}/settings/access`,
  };
}

/**
 * The link teammates can clone, safe to share:
 * - a GitHub remote becomes its https link, because friends rarely have SSH keys set up;
 * - a user name, password or token in an https link is removed (git can keep a
 *   token there, and this message gets pasted into group chats);
 * - anything else (another host over SSH, a folder) is kept as it is.
 */
export function cloneLink(remoteUrl: string): string {
  const url = remoteUrl.trim();
  const repoPath = githubRepoPath(url);
  if (repoPath !== null) {
    return `https://github.com/${repoPath}.git`;
  }
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      parsed.username = '';
      parsed.password = '';
      return parsed.toString();
    } catch {
      // Not a URL after all: strip anything that looks like "user:secret@".
      return url.replace(/^(https?:\/\/)[^@/]*@/i, '$1');
    }
  }
  return url;
}

/** The folder `git clone <link>` makes: the link's last part, without ".git". */
export function cloneFolder(cloneUrl: string): string {
  const last =
    cloneUrl
      .replace(/[\\/]+$/, '')
      .split(/[\\/:]/)
      .pop() ?? '';
  return last.replace(/\.git$/i, '') || 'the repo';
}

function inviteMessage(project: string, command: string, cloneUrl: string | null): string {
  // "22.20.0" reads better as "22.20".
  const node = MIN_NODE_VERSION.replace(/\.0$/, '');
  const getRepo =
    cloneUrl === null
      ? "2. Get the repo from your team leader (it isn't online yet)."
      : `2. Get the repo:   git clone ${cloneUrl}`;
  const join =
    cloneUrl === null
      ? `3. Join the team:  in the repo's folder, run  ${command} join`
      : `3. Join the team:  cd ${cloneFolder(cloneUrl)}   then   ${command} join`;
  return [
    `You're in the ${project} team on stayonlane. To join (about 5 minutes):`,
    `1. Install Node.js ${node} or newer (https://nodejs.org) and git.`,
    getRepo,
    join,
    `It shows your part and your first task. To see the team's board:  ${command} ui`,
  ].join('\n');
}
