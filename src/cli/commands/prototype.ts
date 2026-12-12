// stayonlane prototype [list] [--json]
// stayonlane prototype new "<title>" [--brief "<what to try>"] [--for riya,arjun]
// stayonlane prototype pick <round> <member> --why "<reason>"

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { newRound, pickPrototype } from '../../core/ops/prototype.js';
import { loadView } from '../../core/ops/view.js';
import { renderRounds, roundEntries } from '../../core/prototypes.js';
import { openRepo, type Repo } from '../../core/repo.js';
import { fetchNote } from '../../core/staleness.js';
import { displayName } from '../../core/team.js';
import { parseOrExplain, requireArg, splitList } from '../args.js';
import { reportTeamChange, say, sayDone, sayJson, warn } from '../output.js';
import { terminalStyle } from '../style.js';

export const usage = `Usage: stayonlane prototype [list] [--json]
       stayonlane prototype new "<title>" [--brief "<what to try>"] [--for <member>,<member>]
       stayonlane prototype pick <round> <member> --why "<reason>"

Try directions fast. new (leaders): starts a round; everyone with a lane (or
just --for) gets a task to prototype their own part in their own style, as a
page that opens in a browser, in prototypes/<round>/<their id>/. Only they
edit that folder.

pick (leaders): once a prototype is merged, makes it the team's direction.
Every teammate's brief then says to follow it, with your reason.

list (or no subcommand): each round, where each prototype is, and the pick.`;

const NEW_USAGE =
  'stayonlane prototype new "<title>" [--brief "<what to try>"] [--for <member>,<member>]';
const PICK_USAGE = 'stayonlane prototype pick <round> <member> --why "<reason>"';

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        brief: { type: 'string' },
        for: { type: 'string' },
        why: { type: 'string' },
        json: { type: 'boolean' },
      },
      allowPositionals: true,
      strict: true,
    }),
  );
  const [subcommand, ...rest] = positionals;
  const repo = await openRepo(cwd);

  if (subcommand === undefined || subcommand === 'list') {
    await list(repo, values.json === true);
    return;
  }
  if (subcommand === 'new') {
    const members = splitList(values.for);
    const result = await newRound(repo, {
      title: requireArg(rest[0], 'the round title', NEW_USAGE),
      ...(values.brief !== undefined && { brief: values.brief }),
      ...(members.length > 0 && { members }),
    });
    const { command } = result.team.config.settings;
    sayDone(`Started the prototype round "${result.round.title}" (${result.file}).`);
    for (const task of result.tasks) {
      const folder = `prototypes/${result.round.slug}/${task.member}/`;
      say(`  ${task.id} ${displayName(result.team, task.member)} (${task.lane}): ${folder}`);
    }
    reportTeamChange(result.outcome, command);
    say(
      `Next: tell your group. Each person says "work on my part" to their AI: it starts its task and builds only in its folder.`,
    );
    say(`Once they're merged, look at them together: ${command} prototype`);
    result.warnings.forEach((warning) => warn(warning));
    return;
  }
  if (subcommand === 'pick') {
    const result = await pickPrototype(repo, {
      slug: requireArg(rest[0], 'the round (see: stayonlane prototype)', PICK_USAGE),
      member: requireArg(rest[1], 'whose prototype', PICK_USAGE),
      why: requireArg(values.why, '--why "<what makes it the one>"', PICK_USAGE),
    });
    const name = displayName(result.team, rest[1] ?? '');
    sayDone(`Picked ${name}'s prototype as the team's direction.`);
    reportTeamChange(result.outcome, result.team.config.settings.command);
    say("Every teammate's brief now says to follow it, after their next sync.");
    return;
  }
  throw new UsageError(
    `unknown subcommand "prototype ${subcommand}".`,
    usage.split('\n')[0] ?? usage,
  );
}

async function list(repo: Repo, json: boolean): Promise<void> {
  const view = await loadView(repo);
  const { team, board } = view;
  const { rounds } = board;
  if (json) {
    sayJson({
      rounds: rounds.map((round) => ({ ...round, entries: roundEntries(round, board) })),
      warnings: board.warnings,
    });
    return;
  }
  const { command } = team.config.settings;
  say(
    renderRounds({
      rounds,
      board,
      name: (id) => displayName(team, id),
      isLeader: view.me?.role === 'leader',
      command,
      fetchNote: fetchNote(board.fetchedAt, new Date(), command),
      style: terminalStyle(),
    }),
  );
  board.warnings.forEach((warning) => warn(warning));
}
