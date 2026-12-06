// stayinlane inbox
// stayinlane inbox accept <item> [--owner <id>] [--lane <lane>]
// stayinlane inbox decline <item> [--reason "<why>"]

import { parseArgs } from 'node:util';
import { UsageError } from '../../core/errors.js';
import { renderInbox } from '../../core/inbox.js';
import { acceptItem, declineItem, loadInbox } from '../../core/ops/inbox.js';
import { openRepo } from '../../core/repo.js';
import { fetchNote } from '../../core/staleness.js';
import { displayName } from '../../core/team.js';
import { parseOrExplain, requireArg } from '../args.js';
import { reportTeamChange, say, sayDone, warn } from '../output.js';
import { terminalStyle } from '../style.js';

export const usage = `Usage: stayinlane inbox
       stayinlane inbox accept <item> [--owner <member>] [--lane <lane>]
       stayinlane inbox decline <item> [--reason "<why>"]

The team's ideas and requests (from "propose" and "request"). Leaders, and
the owners of an item's lane, accept an item: it becomes a task that
remembers whose idea it was. An idea goes to whoever proposed it unless you
pass --owner; a request stays open for its lane. Declining removes the item,
with your reason in the commit message. <item> is its id, or the start of it.`;

const ACCEPT_USAGE = 'stayinlane inbox accept <item> [--owner <member>] [--lane <lane>]';
const DECLINE_USAGE = 'stayinlane inbox decline <item> [--reason "<why>"]';

export async function run(args: string[], cwd: string): Promise<void> {
  const { values, positionals } = parseOrExplain(usage, () =>
    parseArgs({
      args,
      options: {
        owner: { type: 'string' },
        lane: { type: 'string' },
        reason: { type: 'string' },
      },
      allowPositionals: true,
      strict: true,
    }),
  );
  const [subcommand, item] = positionals;
  const repo = await openRepo(cwd);

  if (subcommand === undefined) {
    const view = await loadInbox(repo);
    say(
      renderInbox({
        ...view,
        fetchNote: fetchNote(view.fetchedAt, new Date(), view.team.config.settings.command),
        style: terminalStyle(),
      }),
    );
    return;
  }

  if (subcommand === 'accept') {
    const result = await acceptItem(repo, {
      item: requireArg(item, 'the item id (see: stayinlane inbox)', ACCEPT_USAGE),
      ...(values.owner !== undefined && { owner: values.owner }),
      ...(values.lane !== undefined && { lane: values.lane }),
    });
    const { team, taskId, taskFile, command } = result;
    const owner = result.item.kind === 'idea' ? (values.owner ?? result.item.from) : values.owner;
    sayDone(`Accepted ${result.item.id}: it's now ${taskId} (${taskFile}).`);
    say(
      owner !== undefined
        ? `${displayName(team, owner)} builds it; it was ${displayName(team, result.item.from)}'s idea.`
        : `It's open for lane ${result.item.lane ?? ''} to start; it came from ${displayName(team, result.item.from)}.`,
    );
    reportTeamChange(result.outcome, command);
    result.warnings.forEach((warning) => warn(warning));
    return;
  }

  if (subcommand === 'decline') {
    const result = await declineItem(repo, {
      item: requireArg(item, 'the item id (see: stayinlane inbox)', DECLINE_USAGE),
      ...(values.reason !== undefined && { reason: values.reason }),
    });
    sayDone(`Declined ${result.item.id}: it's out of the inbox.`);
    reportTeamChange(result.outcome, result.command);
    if (values.reason === undefined) {
      say(`Tip: say why next time with --reason "...", so ${result.item.from} knows.`);
    }
    return;
  }

  throw new UsageError(`unknown subcommand "inbox ${subcommand}".`, 'stayinlane inbox --help');
}
