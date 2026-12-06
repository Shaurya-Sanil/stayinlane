// GitHub files (docs/SPEC.md section 3.5): CODEOWNERS, so a pull request that
// touches Riya's lane asks Riya to review it, and a pull request template that
// asks for the task id. Both are marker blocks: text outside our block belongs
// to the team and is never touched.
//
// Checked against GitHub's docs (2026-12-06): GitHub uses the first
// CODEOWNERS it finds in .github/, the root, then docs/; the last matching
// line wins; a pattern without a slash matches at any depth, and one starting
// with "/" is anchored to the root; "!" and "[ ]" don't work, and a line with
// bad syntax is skipped. Code owners need write access to the repo.

import { expandBraces } from './lanes.js';
import { leaders, type FileSource, type Team } from './team.js';

/** Where GitHub looks for CODEOWNERS, in its order. */
export const CODEOWNERS_FILES = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS'];

/** Where a single pull request template can live (GitHub accepts either case). */
export const PR_TEMPLATE_FILES = [
  '.github/pull_request_template.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
  'pull_request_template.md',
  'PULL_REQUEST_TEMPLATE.md',
  'docs/pull_request_template.md',
  'docs/PULL_REQUEST_TEMPLATE.md',
];

/**
 * The file to put our block in: the first one that already exists, else the
 * first choice. GitHub reads only one CODEOWNERS, so writing a second one
 * would silently switch off a team's own file.
 */
export async function pickExisting(source: FileSource, candidates: string[]): Promise<string> {
  for (const file of candidates) {
    if ((await source.read(file)) !== null) {
      return file;
    }
  }
  return candidates[0] ?? '';
}

/**
 * The CODEOWNERS lines, or null when nobody has a GitHub username yet (GitHub
 * needs @usernames; emails would put private addresses in the repo).
 *
 * One line per lane path in team.yml order, then one per shared file for the
 * leaders. Later lines win on GitHub, so the leaders win on shared files.
 */
export function codeownersBody(team: Team): string | null {
  const handle = (id: string): string | null => {
    const github = team.members.find((member) => member.id === id)?.github;
    return github ? `@${github.replace(/^@/, '')}` : null;
  };
  const handles = (ids: string[]) => ids.map(handle).filter((value) => value !== null);

  const lines: string[] = [];
  for (const lane of team.config.lanes) {
    const owners = handles(lane.owners);
    if (owners.length > 0) {
      lines.push(...lane.paths.flatMap(expandBraces).map((glob) => codeownersLine(glob, owners)));
    }
  }
  const leaderHandles = handles(leaders(team).map((leader) => leader.id));
  if (leaderHandles.length > 0) {
    lines.push(
      ...team.config.shared
        .flatMap(expandBraces)
        .map((glob) => codeownersLine(glob, leaderHandles)),
    );
  }
  return lines.length > 0 ? lines.join('\n') : null;
}

function codeownersLine(glob: string, owners: string[]): string {
  // Character ranges, negation, "#" and spaces can't be written in CODEOWNERS
  // (GitHub would skip the line anyway); say so instead of writing a bad line.
  if (/[[\]!#\s\\]/.test(glob)) {
    return `# not supported in CODEOWNERS, so nobody is asked to review: ${glob}`;
  }
  // A leading "/" anchors it to the repo root, like our lane paths.
  const pattern = glob.startsWith('/') ? glob : `/${glob}`;
  return `${pattern} ${owners.join(' ')}`;
}

/** The pull request template's block. GitHub fills it into new pull requests. */
export function pullRequestTemplateBody(): string {
  return [
    '**Task:** T-',
    '<!-- the task id from .team/tasks/, like T-012 -->',
    '',
    '**What changed**',
    '<!-- one or two lines -->',
    '',
    '**How to check it**',
    '<!-- the steps a reviewer follows -->',
    '',
    '**Files outside my lane**',
    '<!-- none, or which ones and why: their owners should review them -->',
  ].join('\n');
}
