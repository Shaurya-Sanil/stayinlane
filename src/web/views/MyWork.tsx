// "My work": your `brief` as a page (docs/SPEC.md section 12.2). The same
// data your AI gets from `stayinlane brief`, laid out for people.

import type { BriefData, Snapshot } from '../../core/snapshot-types.js';
import { itemsForMe } from '../lib/actions.js';
import { capitalize } from '../lib/board-view.js';
import { CliText, Command, LaneChip, PathCode, StateBadge, TaskLink } from '../components/bits.js';

interface Props {
  snapshot: Snapshot;
  onOpen(taskId: string): void;
}

export function MyWork({ snapshot, onOpen }: Props) {
  const { brief } = snapshot;
  const waiting = itemsForMe(snapshot);
  if (brief === null) {
    return (
      <div className="empty-state">
        <h1>You haven't joined yet</h1>
        <p>Link your git email to your member file once, in the terminal:</p>
        <Command>{`${snapshot.command} join`}</Command>
      </div>
    );
  }

  return (
    <div className="work">
      <div className="work-main">
        <header className="page-header">
          <h1>Hi, {brief.me.name}</h1>
          <p className="muted">
            {brief.lanes.length > 0 ? 'Your lanes: ' : 'You have no lanes yet.'}
            {brief.lanes.map((lane) => (
              <LaneChip key={lane} snapshot={snapshot} lane={lane} />
            ))}
            {brief.branch && (
              <>
                {' '}
                &middot; on branch <PathCode path={brief.branch} />
              </>
            )}
          </p>
        </header>

        {waiting > 0 && (
          <div className="notice notice-info">
            {waiting === 1 ? 'An idea or request is' : `${waiting} ideas or requests are`} waiting
            for you to decide. <a href="#/report">Open the Report page</a>
          </div>
        )}

        <div className="callout">
          <h2>Next</h2>
          <p>
            <CliText text={capitalize(brief.next.replace(/^Next: /, ''))} />
          </p>
        </div>

        <CurrentTask brief={brief} onOpen={onOpen} />

        <section className="card-section">
          <h2>Changed at your last sync</h2>
          {brief.changes.length > 0 ? (
            <ul className="plain-list">
              {brief.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              Nothing recorded. <Command>{`${snapshot.command} sync`}</Command> downloads your
              team's work and notes what changed.
            </p>
          )}
        </section>
      </div>

      <aside className="work-side">
        <section className="card-section">
          <h2>Teammates</h2>
          {brief.teammates.length > 0 ? (
            <ul className="plain-list">
              {brief.teammates.map(({ name, task }) => (
                <li key={task.id}>
                  <span className="muted">{name}</span>
                  <TaskLink task={task} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nobody else has a task in progress.</p>
          )}
        </section>

        <section className="card-section">
          <h2>Your files</h2>
          {brief.files.length > 0 ? (
            <ul className="plain-list">
              {brief.files.map((file) => (
                <li key={file}>
                  <PathCode path={file} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No lane paths yet.</p>
          )}
          {brief.shared.length > 0 && (
            <>
              <h3>Shared with everyone</h3>
              <p className="muted small">
                Smallest possible edit, and add "shared: &lt;file&gt;" to the commit message.
              </p>
              <ul className="plain-list">
                {brief.shared.map((file) => (
                  <li key={file}>
                    <PathCode path={file} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card-section">
          <h2>Rules</h2>
          <p>
            <PathCode path={brief.rules.file} />
            {brief.rules.sections.length > 0
              ? `: read the sections ${brief.rules.sections.join(', ')}.`
              : ': read the sections for your change.'}
          </p>
          {brief.laneNotes.map((note) => (
            <p key={note}>
              Lane notes: <PathCode path={note} />
            </p>
          ))}
        </section>

        <p className="muted small">
          Your AI gets this same page as text from <Command>{`${snapshot.command} brief`}</Command>
        </p>
      </aside>
    </div>
  );
}

function CurrentTask({ brief, onOpen }: { brief: BriefData; onOpen(taskId: string): void }) {
  const task = brief.current;
  if (task === null) {
    const list = brief.yourTasks.length > 0 ? brief.yourTasks : brief.freeTasks;
    return (
      <section className="card-section">
        <h2>{brief.yourTasks.length > 0 ? 'Your tasks' : 'Free tasks in your lanes'}</h2>
        {list.length > 0 ? (
          <ul className="plain-list">
            {list.map((item) => (
              <li key={item.id}>
                <TaskLink task={item} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nothing for you right now.</p>
        )}
      </section>
    );
  }

  const acceptance = task.acceptance.filter((line) => !/^TODO\b/.test(line));
  return (
    <section className="card-section current-task">
      <div className="current-top">
        <span className="task-id">{task.id}</span>
        <StateBadge state={task.state} />
        <button type="button" className="link" onClick={() => onOpen(task.id)}>
          Details
        </button>
      </div>
      <h2 className="current-title">{task.title}</h2>
      {task.goal && <p>{task.goal}</p>}
      {acceptance.length > 0 && (
        <>
          <h3>Done when</h3>
          <ul className="checklist">
            {acceptance.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      {task.dependsOn.length > 0 && (
        <>
          <h3>Depends on</h3>
          <ul className="plain-list">
            {task.dependsOn.map((dependency) => (
              <li key={dependency.id}>
                <TaskLink task={dependency} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </>
      )}
      {brief.contracts.length > 0 && (
        <>
          <h3>Contracts</h3>
          <ul className="plain-list">
            {brief.contracts.map((contract) => (
              <li key={contract.name}>
                <PathCode path={contract.file} />
                {contract.summary && <span className="muted"> {contract.summary}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
