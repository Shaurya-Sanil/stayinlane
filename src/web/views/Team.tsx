// "Team": who is on it, what they're doing, and who owns which part of the
// code (docs/SPEC.md section 12.2).

import { useState } from 'react';
import type { Snapshot } from '../../core/snapshot-types.js';
import { isLeader } from '../lib/actions.js';
import { activeTasks, count, countByState, initials, latestActivity } from '../lib/board-view.js';
import { Command, LaneChip, LastCommit, PathCode, Person, TaskLink } from '../components/bits.js';
import { AddLaneDialog, AddMemberDialog } from '../components/Forms.js';

interface Props {
  snapshot: Snapshot;
  onOpen(taskId: string): void;
}

export function Team({ snapshot, onOpen }: Props) {
  const [adding, setAdding] = useState<'member' | 'lane' | null>(null);
  const leader = isLeader(snapshot);
  const close = () => setAdding(null);

  return (
    <div className="team">
      {adding === 'member' && <AddMemberDialog snapshot={snapshot} onClose={close} />}
      {adding === 'lane' && <AddLaneDialog snapshot={snapshot} onClose={close} />}
      <header className="page-header">
        <h1>Team</h1>
        <p className="muted">
          {count(snapshot.members.length, 'member')} &middot; {count(snapshot.lanes.length, 'lane')}{' '}
          &middot; {count(snapshot.tasks.length, 'task')}
        </p>
      </header>

      <section aria-labelledby="members-title">
        <div className="section-head">
          <h2 id="members-title" className="section-title">
            Members
          </h2>
          {leader && (
            <button type="button" className="button" onClick={() => setAdding('member')}>
              Add member
            </button>
          )}
        </div>
        <ul className="member-grid">
          {snapshot.members.map((member) => {
            const active = activeTasks(snapshot, member.id);
            const counts = countByState(snapshot.tasks.filter((t) => t.owner === member.id));
            const latest = latestActivity(active);
            return (
              <li key={member.id} className="member-card">
                <div className="member-top">
                  <span className="avatar avatar-large" aria-hidden="true">
                    {initials(member.name)}
                  </span>
                  <div>
                    <div className="member-name">
                      {member.name}
                      {snapshot.me?.id === member.id && <span className="muted"> (you)</span>}
                    </div>
                    <div className="muted small">
                      {member.role === 'leader' ? 'Leader' : 'Member'}
                      {member.github && (
                        <>
                          {' '}
                          &middot;{' '}
                          <a
                            href={`https://github.com/${member.github}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            @{member.github}
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="member-lanes">
                  {member.lanes.length > 0 ? (
                    member.lanes.map((lane) => (
                      <LaneChip key={lane} snapshot={snapshot} lane={lane} />
                    ))
                  ) : (
                    <span className="muted small">No lanes</span>
                  )}
                </div>
                <div className="member-now">
                  {active.length > 0 ? (
                    active.map((task) => <TaskLink key={task.id} task={task} onOpen={onOpen} />)
                  ) : (
                    <span className="muted small">Not on a task right now</span>
                  )}
                  {latest && <LastCommit task={latest} stuckHint />}
                </div>
                <div className="muted small">
                  {counts.todo} to do &middot; {counts['in-progress'] + counts['in-review']} open
                  &middot; {counts.done} done
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="lanes-title">
        <div className="section-head">
          <h2 id="lanes-title" className="section-title">
            Lanes
          </h2>
          {leader && (
            <button type="button" className="button" onClick={() => setAdding('lane')}>
              Add lane
            </button>
          )}
        </div>
        {snapshot.lanes.length === 0 ? (
          <div className="card-section">
            <p>No lanes yet. A leader adds one in the terminal:</p>
            <Command>{`${snapshot.command} lane add <id> --paths "src/x/**" --owner <member>`}</Command>
          </div>
        ) : (
          <ul className="lane-list">
            {snapshot.lanes.map((lane) => {
              const counts = countByState(snapshot.tasks.filter((t) => t.lane === lane.id));
              return (
                <li key={lane.id} className="lane-row">
                  <div className="lane-name">
                    <LaneChip snapshot={snapshot} lane={lane.id} />
                    <span className="muted small">
                      {counts.todo + counts['in-progress'] + counts['in-review']} open &middot;{' '}
                      {counts.done} done
                    </span>
                  </div>
                  <div className="lane-owners">
                    {lane.owners.map((owner) => (
                      <Person key={owner} snapshot={snapshot} id={owner} />
                    ))}
                  </div>
                  <ul className="lane-paths">
                    {lane.paths.map((path) => (
                      <li key={path}>
                        <PathCode path={path} />
                      </li>
                    ))}
                  </ul>
                  {lane.notes && <p className="lane-notes">{lane.notes}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {snapshot.shared.length > 0 && (
        <section aria-labelledby="shared-title">
          <h2 id="shared-title" className="section-title">
            Shared files
          </h2>
          <div className="card-section">
            <p className="muted">
              Every lane may need these. Keep edits small, and add "shared: &lt;file&gt;" to the
              commit message.
            </p>
            <ul className="inline-list">
              {snapshot.shared.map((file) => (
                <li key={file}>
                  <PathCode path={file} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
