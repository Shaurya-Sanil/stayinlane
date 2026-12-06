// "Lanes", the home page (docs/SPEC.md section 12.2): the team drawn as a
// transit map. Each lane is a line in its own color. Its tasks are stations:
// the finished ones fold into the start of the line, the ones people are on
// now are ringed, and the next few follow. Contracts are interchanges that
// join the lines at their end. Tiles shows the same lanes as one big panel
// each, filling the screen for a projector. The logic lives in
// lib/lane-view.ts; this file only draws it.

import { useState, type CSSProperties } from 'react';
import type { Snapshot, SnapshotTask } from '../../core/snapshot-types.js';
import { formatAge, formatDuration } from '../../core/staleness.js';
import { isLeader } from '../lib/actions.js';
import { STATE_LABELS, count, memberName } from '../lib/board-view.js';
import { useLaneView } from '../lib/hooks.js';
import {
  commitMessage,
  interchangeAt,
  lanesView,
  tileGrid,
  type Interchange,
  type LaneRow,
  type LaneViewName,
  type LanesView,
} from '../lib/lane-view.js';
import { Command, PathCode, Person, TaskLink } from '../components/bits.js';
import { AddLaneDialog, NewTaskDialog } from '../components/Forms.js';
import {
  CrossingIcon,
  InterchangeIcon,
  LinesIcon,
  PlusIcon,
  QuietIcon,
  RequestIcon,
  TilesIcon,
} from '../components/icons.js';

interface Props {
  snapshot: Snapshot;
  onOpen(taskId: string): void;
}

/** What a lane page can open: a new task in a lane, or a new lane. */
type Dialog = { kind: 'task'; lane: string } | { kind: 'lane' } | null;

/** How many folders a lane lists before "+N more". */
const PATHS_SHOWN = 2;

export function Lanes({ snapshot, onOpen }: Props) {
  const view = lanesView(snapshot);
  const [shown, setShown] = useLaneView();
  const [dialog, setDialog] = useState<Dialog>(null);
  const leader = isLeader(snapshot);
  const close = () => setDialog(null);
  const newTask = leader ? (lane: string) => setDialog({ kind: 'task', lane }) : null;
  const { done, total } = snapshot.progress;
  const tiles = shown === 'tiles' && view.lanes.length > 0;

  return (
    <div className={`lanes-page${tiles ? ' is-tiles' : ''}`}>
      {dialog?.kind === 'task' && (
        <NewTaskDialog snapshot={snapshot} lane={dialog.lane} onClose={close} />
      )}
      {dialog?.kind === 'lane' && <AddLaneDialog snapshot={snapshot} onClose={close} />}

      <header className="lanes-header">
        <div>
          <h1>Lanes</h1>
          <p className="muted">
            {count(view.lanes.length, 'lane')} &middot; {done} of {count(total, 'task')} done
          </p>
        </div>
        {view.lanes.length > 0 && <ViewSwitch shown={shown} onChange={setShown} />}
        {leader && (
          <button type="button" className="button" onClick={() => setDialog({ kind: 'lane' })}>
            Add lane
          </button>
        )}
      </header>

      {view.lanes.length === 0 ? (
        <NoLanes snapshot={snapshot} />
      ) : tiles ? (
        <TilesView snapshot={snapshot} view={view} onOpen={onOpen} />
      ) : (
        <ul
          className="lines"
          aria-label="Lanes as lines"
          // The interchanges' columns at the end of the lines (styles.css .line-end).
          style={{ '--ix': view.interchanges.length } as CSSProperties}
        >
          {view.lanes.map((lane, row) => (
            <LaneLine
              key={lane.id}
              snapshot={snapshot}
              lane={lane}
              row={row}
              interchanges={view.interchanges}
              onOpen={onOpen}
              onNewTask={newTask}
            />
          ))}
        </ul>
      )}

      {view.strays.length > 0 && (
        <section className="strays" aria-labelledby="strays-title">
          <h2 id="strays-title">In a lane that isn't on the team</h2>
          <p className="muted">Give these a lane again, or ask your leader about them.</p>
          <ul className="plain-list">
            {view.strays.map((task) => (
              <li key={task.id}>
                <TaskLink task={task} onOpen={onOpen} /> <code>{task.lane}</code>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!tiles && view.shared.length > 0 && (
        <section className="shared-line" aria-labelledby="shared-title">
          <h2 id="shared-title">Shared</h2>
          <div>
            <ul className="inline-list">
              {view.shared.map((file) => (
                <li key={file}>
                  <PathCode path={file} />
                </li>
              ))}
            </ul>
            <p className="muted">
              Every lane may change these. Keep edits small, and add "shared: &lt;file&gt;" to the
              commit message.
            </p>
          </div>
        </section>
      )}

      {view.withoutLane.length > 0 && (
        <p className="muted without-lane">
          {view.withoutLane
            .map((member) => `${member.name}${member.role === 'leader' ? ' (leader)' : ''}`)
            .join(', ')}{' '}
          {view.withoutLane.length === 1 ? 'owns' : 'own'} no lane.
        </p>
      )}
    </div>
  );
}

/** Lines or Tiles. Your choice is remembered in this browser. */
function ViewSwitch({
  shown,
  onChange,
}: {
  shown: LaneViewName;
  onChange(view: LaneViewName): void;
}) {
  return (
    <div className="segmented" role="group" aria-label="Show lanes as">
      <button type="button" aria-pressed={shown === 'lines'} onClick={() => onChange('lines')}>
        <LinesIcon /> Lines
      </button>
      <button type="button" aria-pressed={shown === 'tiles'} onClick={() => onChange('tiles')}>
        <TilesIcon /> Tiles
      </button>
    </div>
  );
}

/** One lane as a line: who owns it on the left, its stations along the line. */
function LaneLine({
  snapshot,
  lane,
  row,
  interchanges,
  onOpen,
  onNewTask,
}: {
  snapshot: Snapshot;
  lane: LaneRow;
  /** This lane's place on the page, for the interchanges. */
  row: number;
  interchanges: Interchange[];
  onOpen(taskId: string): void;
  onNewTask: ((lane: string) => void) | null;
}) {
  const empty = lane.total === 0;
  return (
    <li className={`line-row lane-${lane.color}${lane.mine ? ' is-mine' : ''}`}>
      <div className="line-label">
        <span className="bullet" aria-hidden="true">
          {lane.bullet}
        </span>
        <div className="line-who">
          <h2 className="line-name">
            {lane.id}
            {lane.mine && <span className="mine-tag">your lane</span>}
          </h2>
          <div className="line-owners">
            {lane.owners.map((owner) => (
              <Person key={owner} snapshot={snapshot} id={owner} />
            ))}
          </div>
          {lane.notes && <p className="line-notes">{lane.notes}</p>}
          <Paths paths={lane.paths} />
        </div>
      </div>

      <div className="line-body">
        <ol className={`line${empty ? ' line-empty' : ''}`}>
          {lane.counts.done > 0 && (
            <li className="station station-terminus">
              <span className="stop stop-done" aria-hidden="true" />
              <span className="station-label">
                <span className="station-title">{lane.counts.done} done</span>
              </span>
            </li>
          )}
          {lane.current.map((task) => (
            <Station key={task.id} snapshot={snapshot} lane={lane} task={task} onOpen={onOpen} />
          ))}
          {lane.next.map((task) => (
            <Station key={task.id} snapshot={snapshot} lane={lane} task={task} onOpen={onOpen} />
          ))}
          {lane.moreToDo > 0 && (
            <li className="station station-more">
              <span className="stop stop-more" aria-hidden="true" />
              <span className="station-label">
                <span className="station-title">+{lane.moreToDo} more to do</span>
              </span>
            </li>
          )}
          {empty && (
            <li className="station station-none">
              <span className="station-label muted">No tasks yet</span>
            </li>
          )}
          {onNewTask && (
            <li className="station station-add">
              <button
                type="button"
                className="icon-button"
                title={`New task in ${lane.id}`}
                aria-label={`New task in ${lane.id}`}
                onClick={() => onNewTask(lane.id)}
              >
                <PlusIcon />
              </button>
            </li>
          )}
          {/* The rest of the line, still to be built, up to its end. */}
          <li className="line-tail" aria-hidden="true" />
        </ol>
        <Signals snapshot={snapshot} lane={lane} />
      </div>
      <LineEnd row={row} interchanges={interchanges} />
    </li>
  );
}

/**
 * Where a line ends: a terminus bar, and the interchanges in their columns.
 * An interchange is an upright capsule that joins the lines of the lanes in
 * one contract; a line it only passes by runs over it. The words are in the
 * contract flags under the line, so this drawing is hidden from screen
 * readers.
 */
function LineEnd({ row, interchanges }: { row: number; interchanges: Interchange[] }) {
  return (
    <div className="line-end" aria-hidden="true">
      {interchanges.map((interchange) => {
        const part = interchangeAt(interchange, row);
        return (
          part !== null && (
            <span
              key={interchange.name}
              className={`interchange interchange-${part}`}
              style={{ '--slot': interchange.slot } as CSSProperties}
              title={interchange.name}
            />
          )
        );
      })}
    </div>
  );
}

/** One task on a line. Its shape says its state; the words say it too. */
function Station({
  snapshot,
  lane,
  task,
  onOpen,
}: {
  snapshot: Snapshot;
  lane: LaneRow;
  task: SnapshotTask;
  onOpen(taskId: string): void;
}) {
  // The lane's own owner is already named on the left; anyone else is named here.
  const owner =
    task.owner !== null && !(lane.owners.length === 1 && lane.owners[0] === task.owner)
      ? memberName(snapshot, task.owner)
      : null;
  return (
    <li className={`station station-${task.state}${task.quiet ? ' is-quiet' : ''}`}>
      <button
        type="button"
        className="station-button"
        aria-label={`${task.id} ${task.title}, ${STATE_LABELS[task.state].toLowerCase()}`}
        onClick={() => onOpen(task.id)}
      >
        <span className={`stop stop-${task.state}`} aria-hidden="true" />
        <span className="station-label">
          <span className="station-title">
            <span className="task-id">{task.id}</span> {task.title}
          </span>
          <StationDetail task={task} owner={owner} />
        </span>
      </button>
    </li>
  );
}

function StationDetail({ task, owner }: { task: SnapshotTask; owner: string | null }) {
  const now = new Date();
  if (task.state === 'todo') {
    return (
      <span className="station-detail">
        To do &middot; {task.owner === null ? 'no owner yet' : (owner ?? 'next up')}
      </span>
    );
  }
  if (task.state === 'in-review') {
    return <span className="station-detail">In review{owner && <> &middot; {owner}</>}</span>;
  }
  const message = commitMessage(task);
  const at = task.lastCommitAt === null ? null : new Date(task.lastCommitAt);
  return (
    <>
      <span className="station-detail">
        {owner && <>{owner} &middot; </>}
        {message ?? 'In progress'}
        {at && !task.quiet && <> &middot; {formatAge(at, now)}</>}
      </span>
      {task.quiet && at && (
        <span className="flag flag-quiet">
          <QuietIcon /> No commits for {formatDuration(at, now)}: ask if they're stuck
        </span>
      )}
    </>
  );
}

/** What else needs a look in this lane: crossings, requests, contracts. */
function Signals({ snapshot, lane }: { snapshot: Snapshot; lane: LaneRow }) {
  const crossing = lane.crossings[0];
  const request = lane.requests[0];
  if (
    crossing === undefined &&
    request === undefined &&
    lane.gives.length + lane.uses.length === 0
  ) {
    return null;
  }
  return (
    <ul className="signals">
      {crossing && (
        <li className="flag flag-crossing" title={`Commit ${crossing.sha}`}>
          <CrossingIcon />
          <span>
            {memberName(snapshot, crossing.author)} changed <PathCode path={crossing.file} /> in
            this lane
            {lane.crossings.length > 1 &&
              ` (and ${count(lane.crossings.length - 1, 'more commit')})`}
          </span>
        </li>
      )}
      {request && (
        <li>
          <a className="flag flag-request" href="#/report">
            <RequestIcon />
            <span>
              {lane.requests.length === 1
                ? `A ${request.kind} waits: ${request.title}`
                : `${lane.requests.length} ideas and requests wait`}
            </span>
          </a>
        </li>
      )}
      {lane.gives.map((contract) => (
        <li key={`gives-${contract.name}`} className="flag flag-contract">
          <InterchangeIcon />
          <span>
            Gives <strong>{contract.name}</strong>
            {contract.lanes.length > 0 && ` to ${contract.lanes.join(', ')}`}
          </span>
        </li>
      ))}
      {lane.uses.map((contract) => (
        <li key={`uses-${contract.name}`} className="flag flag-contract">
          <InterchangeIcon />
          <span>
            Uses <strong>{contract.name}</strong>
            {contract.lanes.length > 0 && ` from ${contract.lanes.join(', ')}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Tiles: one panel per lane, sized to fill the screen for a projector, and a
 * rail with what a meeting needs next: what's waiting, the contracts between
 * lanes, and the shared files.
 */
function TilesView({
  snapshot,
  view,
  onOpen,
}: {
  snapshot: Snapshot;
  view: LanesView;
  onOpen(taskId: string): void;
}) {
  const grid = tileGrid(view.lanes.length);
  return (
    <div className="tiles-layout">
      <ul
        className="tiles"
        aria-label="Lanes as tiles"
        style={{ '--columns': grid.columns, '--rows': grid.rows } as CSSProperties}
      >
        {view.lanes.map((lane) => (
          <LaneTile key={lane.id} snapshot={snapshot} lane={lane} onOpen={onOpen} />
        ))}
      </ul>
      <TilesRail snapshot={snapshot} shared={view.shared} />
    </div>
  );
}

function TilesRail({ snapshot, shared }: { snapshot: Snapshot; shared: string[] }) {
  const { inbox, contracts } = snapshot;
  if (inbox.length === 0 && contracts.length === 0 && shared.length === 0) {
    return null;
  }
  return (
    <aside className="tiles-rail" aria-label="For the meeting">
      {inbox.length > 0 && (
        <section>
          <h2>waiting to decide</h2>
          <ul>
            {inbox.slice(0, 4).map((item) => (
              <li key={item.id}>
                <a href="#/report">{item.title}</a>
                <span className="rail-meta">
                  {item.kind === 'idea' ? 'Idea' : 'Request'} from {memberName(snapshot, item.from)}
                  {item.lane !== null && ` for ${item.lane}`}
                </span>
              </li>
            ))}
          </ul>
          {inbox.length > 4 && <a href="#/report">and {inbox.length - 4} more</a>}
        </section>
      )}
      {contracts.length > 0 && (
        <section>
          <h2>contracts</h2>
          <ul>
            {contracts.map((contract) => (
              <li key={contract.name}>
                <span className="rail-name">
                  <InterchangeIcon /> {contract.name}
                </span>
                <span className="rail-meta">
                  {contract.provider ?? 'No lane'} gives it
                  {contract.consumers.length > 0 && `, ${contract.consumers.join(', ')} uses it`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {shared.length > 0 && (
        <section>
          <h2>shared files</h2>
          <ul className="inline-list">
            {shared.map((file) => (
              <li key={file}>
                <PathCode path={file} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}

/** One lane as a big panel in its color: who, what's happening now, how far. */
function LaneTile({
  snapshot,
  lane,
  onOpen,
}: {
  snapshot: Snapshot;
  lane: LaneRow;
  onOpen(taskId: string): void;
}) {
  const now = new Date();
  const working = lane.current.filter((task) => task.state === 'in-progress');
  const reviewing = lane.current.filter((task) => task.state === 'in-review');
  // What's happening now: who's working, else what waits for review, else what's next.
  const shown =
    working.length > 0
      ? working.slice(0, 2)
      : reviewing.length > 0
        ? reviewing.slice(0, 1)
        : lane.next.slice(0, 1);
  const quiet = working.find((task) => task.quiet);
  // The tasks after the one shown above: what the lane does next.
  const upNext = lane.next.filter((task) => !shown.includes(task));
  return (
    <li className={`tile lane-${lane.color}${lane.mine ? ' is-mine' : ''}`}>
      <div className="tile-top">
        <h2 className="tile-name">{lane.id}</h2>
        <p className="tile-owners">
          {lane.owners.map((owner) => memberName(snapshot, owner)).join(', ')}
          {lane.mine && ' (you)'}
        </p>
      </div>
      <div className="tile-now">
        {shown.length === 0 && (
          <p className="tile-quiet-text">{lane.total === 0 ? 'No tasks yet' : 'All done'}</p>
        )}
        {shown.map((task) => {
          const message = commitMessage(task);
          const at = task.lastCommitAt === null ? null : new Date(task.lastCommitAt);
          return (
            <button
              key={task.id}
              type="button"
              className="tile-task"
              onClick={() => onOpen(task.id)}
            >
              <span className="tile-message">
                {task.state === 'todo'
                  ? `Next: ${task.title}`
                  : task.state === 'in-review'
                    ? `In review: ${task.title}`
                    : (message ?? task.title)}
              </span>
              <span className="tile-meta">
                {task.id}{' '}
                {task.state === 'in-progress' ? task.title : STATE_LABELS[task.state].toLowerCase()}
                {at && task.state === 'in-progress' && ` · ${formatAge(at, now)}`}
              </span>
            </button>
          );
        })}
      </div>
      {upNext.length > 0 && (
        <div className="tile-next">
          <h3>next</h3>
          <ul>
            {upNext.map((task) => (
              <li key={task.id}>
                <button type="button" onClick={() => onOpen(task.id)}>
                  <span className="tile-next-id">{task.id}</span> {task.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="tile-foot">
        {lane.total > 0 && (
          <span className="tile-count">
            {lane.counts.done}/{lane.total} done
          </span>
        )}
        {quiet && quiet.lastCommitAt && (
          <span className="tile-flag">
            <QuietIcon /> Quiet {formatDuration(new Date(quiet.lastCommitAt), now)}
          </span>
        )}
        {lane.crossings.length > 0 && (
          <span className="tile-flag">
            <CrossingIcon /> {count(lane.crossings.length, 'change')} by others
          </span>
        )}
      </div>
    </li>
  );
}

/** A lane's folders: the first few, then how many more. */
function Paths({ paths }: { paths: string[] }) {
  const more = paths.length - PATHS_SHOWN;
  return (
    <p className="line-paths" title={paths.join('\n')}>
      {paths.slice(0, PATHS_SHOWN).map((path) => (
        <PathCode key={path} path={path} />
      ))}
      {more > 0 && <span className="muted">+{more} more</span>}
    </p>
  );
}

/** Before there are lanes: what a lane is, and how to make the first ones. */
function NoLanes({ snapshot }: { snapshot: Snapshot }) {
  return (
    <div className="empty-state">
      <h2>No lanes yet</h2>
      <p>
        A lane is one part of the project that one person owns, like the pages or the API. Their AI
        stays inside it. Let your AI split the work into lanes:
      </p>
      <Command>{`${snapshot.command} plan`}</Command>
    </div>
  );
}
