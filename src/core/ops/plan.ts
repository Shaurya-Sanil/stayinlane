// `stayinlane plan check` and `plan apply` (docs/SPEC.md section 13): the plan
// your AI filled in, checked against main, then applied as one team change.

import { rm } from 'node:fs/promises';
import { LanesError } from '../errors.js';
import { stringifyFrontmatter } from '../frontmatter.js';
import {
  ARCHIVE_DIR,
  CONTRACTS_DIR,
  PLAN_FILE,
  PLAN_REQUEST_FILE,
  PROJECT_FILE,
  TASKS_DIR,
  TEAM_FILE,
  toDiskPath,
} from '../paths.js';
import { checkPlan, type PlanCheck, type PlanContext } from '../plan.js';
import { atCommit, workingTree, type Repo } from '../repo.js';
import { commitTeamChange, type ChangeSet, type TeamChangeOutcome } from '../team-commit.js';
import { loadTeam, type FileSource, type Team } from '../team.js';
import { taskIdFromName } from '../tasks.js';
import { fillTemplate } from '../templates.js';
import { normalizeText } from '../text.js';
import { editYaml } from '../yaml-io.js';
import { appendLane, taskIdsOnBranches, writeMember, writeTask } from './leader.js';
import { loadFreshTeam, loadTeamAndMe, mainTarget, regenerate, requireLeader } from './shared.js';

export interface PlanDraftCheck {
  /** The project name, for the summary. */
  project: string;
  check: PlanCheck;
}

/**
 * Checks .team/plan.yml against main, for `plan check`. It downloads nothing,
 * because an AI runs it again after every fix: it reads the newer of your main
 * and the last fetched one, which is what `plan apply` will build on.
 */
export async function checkPlanDraft(repo: Repo): Promise<PlanDraftCheck> {
  const fresh = await loadFreshTeam(repo, 'none');
  const text = await readDraft(repo, fresh.team);
  const branchTaskIds = await taskIdsOnBranches(repo, fresh.team);
  const context = await planContext(atCommit(repo, fresh.base), fresh.team, branchTaskIds);
  return { project: fresh.team.config.project, check: checkPlan(text, context) };
}

export interface ApplyPlanResult extends PlanDraftCheck {
  outcome: TeamChangeOutcome;
}

/**
 * Turns the plan into members, lanes, contracts and tasks in one team change,
 * then deletes the two drafts. Leaders only.
 */
export async function applyPlan(repo: Repo): Promise<ApplyPlanResult> {
  const { team: local, me } = await loadTeamAndMe(repo);
  requireLeader(local, me, 'apply a plan');

  // Check first against the latest main, with every teammate's task branch
  // downloaded, so a new task id can't clash with a claim made a minute ago.
  const fresh = await loadFreshTeam(repo, 'all');
  const text = await readDraft(repo, fresh.team);
  const branchTaskIds = await taskIdsOnBranches(repo, fresh.team);
  const context = await planContext(atCommit(repo, fresh.base), fresh.team, branchTaskIds);
  let check = checkPlan(text, context);

  const outcome = await commitTeamChange(repo, mainTarget(fresh.team.config.settings), {
    message: `team: apply plan (${planCounts(check)})`,
    slug: 'apply-plan',
    async apply(files) {
      // Check again on the exact main this commit builds on: if someone added a
      // lane or a task meanwhile, a clash is caught here, before anything is saved.
      const team = await loadTeam(files);
      const current = await planContext(files, team, branchTaskIds);
      check = checkPlan(text, current);
      await writePlan(files, team, check, current.projectUntouched);
      await regenerate(repo, files);
    },
  });

  // The plan is in git now (on main, or on a pull-request branch): the drafts are done.
  for (const draft of [PLAN_FILE, PLAN_REQUEST_FILE]) {
    await rm(toDiskPath(repo.root, draft), { force: true });
  }
  return { outcome, project: fresh.team.config.project, check };
}

/** "1 member, 2 lanes, 1 contract, 5 tasks": only the parts there are some of. */
export function planCounts(check: PlanCheck): string {
  const counts: [number, string][] = [
    [check.newMembers.length, 'member'],
    [check.plan.lanes.length, 'lane'],
    [check.plan.contracts.length, 'contract'],
    [check.plan.tasks.length, 'task'],
  ];
  return counts
    .filter(([count]) => count > 0)
    .map(([count, word]) => `${count} ${word}${count === 1 ? '' : 's'}`)
    .join(', ');
}

async function readDraft(repo: Repo, team: Team): Promise<string> {
  const text = await workingTree(repo).read(PLAN_FILE);
  if (text === null) {
    throw new LanesError(
      `there's no plan yet (${PLAN_FILE}).`,
      `${team.config.settings.command} plan   (it asks about your project and group, then writes the plan for your AI)`,
    );
  }
  return text;
}

/** What the plan is checked against: the team, the task ids in use, and PROJECT.md. */
async function planContext(
  files: FileSource,
  team: Team,
  branchTaskIds: string[],
): Promise<PlanContext> {
  const names = [...(await files.list(TASKS_DIR)), ...(await files.list(ARCHIVE_DIR))];
  const project = await files.read(PROJECT_FILE);
  return {
    team,
    taskIds: names.map(taskIdFromName).filter((id) => id !== null),
    branchTaskIds,
    // Still exactly what init wrote: the leader hasn't written anything of their own yet.
    projectUntouched:
      project === null ||
      normalizeText(project) === fillTemplate('PROJECT.md', { project: team.config.project }),
  };
}

/** Writes everything the plan adds, the same way the leader commands write each part. */
async function writePlan(
  files: ChangeSet,
  team: Team,
  check: PlanCheck,
  projectUntouched: boolean,
): Promise<void> {
  const { plan } = check;
  for (const member of check.newMembers) {
    writeMember(files, {
      id: member.id,
      name: member.name,
      ...(member.github !== undefined && { github: member.github }),
    });
  }
  for (const lane of plan.lanes) {
    await appendLane(files, lane);
  }
  if (check.newShared.length > 0) {
    const text = (await files.read(TEAM_FILE)) ?? '';
    files.write(
      TEAM_FILE,
      editYaml(text, TEAM_FILE, (doc) => {
        for (const glob of check.newShared) {
          doc.addIn(['shared'], glob);
        }
      }),
    );
  }
  for (const contract of plan.contracts) {
    files.write(
      `${CONTRACTS_DIR}/${contract.name}.md`,
      stringifyFrontmatter(
        {
          name: contract.name,
          provider: contract.provider,
          consumers: contract.consumers,
          summary: contract.summary,
        },
        contract.body,
      ),
    );
  }
  for (const task of plan.tasks) {
    writeTask(files, task);
  }
  if (projectUntouched) {
    files.write(
      PROJECT_FILE,
      fillTemplate('project-from-plan.md', {
        project: team.config.project,
        idea: plan.idea,
        stack: plan.stack ?? '',
      }),
    );
  }
}
