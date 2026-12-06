// The ideas inbox's forms (docs/SPEC.md section 14.5): propose an idea or ask
// another lane, and accept or decline an item. Like the leader's forms, each
// shows the command it's the same as.

import { useState } from 'react';
import type { Snapshot, SnapshotInboxItem } from '../../core/snapshot-types.js';
import type { ActionRequest } from '../lib/actions.js';
import { memberName } from '../lib/board-view.js';
import { ActionForm, Field, type FormProps } from './Forms.js';

/** The lanes you own: an idea is for one of them by default. */
function myLanes(snapshot: Snapshot): string[] {
  const me = snapshot.me;
  return me === null ? [] : snapshot.lanes.filter((l) => l.owners.includes(me.id)).map((l) => l.id);
}

export function ProposeDialog({ snapshot, onClose }: FormProps) {
  const mine = myLanes(snapshot);
  const [kind, setKind] = useState<'idea' | 'request'>('idea');
  const [title, setTitle] = useState('');
  // Like the CLI: your lane, if you have exactly one.
  const [lane, setLane] = useState(mine.length === 1 ? (mine[0] ?? '') : '');
  // A request goes to someone else's lane, so it starts on the first of those.
  const otherLanes = snapshot.lanes.filter((option) => !mine.includes(option.id));
  const [askLane, setAskLane] = useState(otherLanes[0]?.id ?? snapshot.lanes[0]?.id ?? '');
  const [details, setDetails] = useState('');

  const request: ActionRequest = {
    kind: 'inbox-add',
    body: {
      kind,
      title,
      ...(kind === 'idea' && lane !== '' && { lane }),
      ...(kind === 'request' && { lane: askLane }),
      ...(details.trim() !== '' && { details }),
    },
  };

  return (
    <ActionForm
      title={kind === 'idea' ? 'Propose an idea' : 'Ask another lane'}
      submit={kind === 'idea' ? 'Add to the inbox' : 'Send the request'}
      snapshot={snapshot}
      request={request}
      note={
        kind === 'idea'
          ? "A leader, or the lane's owner, turns it into a task. The task remembers it was your idea, and it goes to you."
          : "The lane's owner, or a leader, turns it into a task for that lane. Meanwhile, work on something else."
      }
      onClose={onClose}
    >
      <fieldset className="field">
        <legend>What is it?</legend>
        <div className="choice-list">
          <label className="check">
            <input
              type="radio"
              name="kind"
              checked={kind === 'idea'}
              onChange={() => setKind('idea')}
            />
            An idea for the project
          </label>
          <label className="check">
            <input
              type="radio"
              name="kind"
              checked={kind === 'request'}
              onChange={() => setKind('request')}
            />
            A change I need from another lane
          </label>
        </div>
      </fieldset>
      {kind === 'request' && (
        <Field
          label="Lane to ask"
          hint="Instead of editing its files yourself (or letting your AI)."
        >
          <select value={askLane} onChange={(event) => setAskLane(event.target.value)} required>
            {snapshot.lanes.map((option) => (
              <option key={option.id} value={option.id}>
                {option.id} ({option.owners.map((id) => memberName(snapshot, id)).join(', ')})
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field
        label={kind === 'idea' ? 'Your idea' : 'What you need'}
        hint="Short, like a task title. The rest goes in the details."
      >
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={80}
          placeholder={kind === 'idea' ? 'Dark mode toggle' : 'Add avatar_url to the user API'}
        />
      </Field>
      {kind === 'idea' && (
        <Field label="Lane" optional hint="Which part of the code it would change.">
          <select value={lane} onChange={(event) => setLane(event.target.value)}>
            <option value="">Not sure yet</option>
            {snapshot.lanes.map((option) => (
              <option key={option.id} value={option.id}>
                {option.id}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Details" optional hint="Why it helps, or what exactly you need.">
        <textarea
          className="prose-input"
          rows={3}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </Field>
    </ActionForm>
  );
}

interface ItemProps extends FormProps {
  item: SnapshotInboxItem;
}

export function AcceptDialog({ snapshot, item, onClose }: ItemProps) {
  // Like the CLI: an idea goes to whoever had it; a request stays open.
  const [owner, setOwner] = useState(item.kind === 'idea' ? item.from : '');
  const [lane, setLane] = useState(item.lane ?? snapshot.lanes[0]?.id ?? '');
  const ownerChanged = owner !== (item.kind === 'idea' ? item.from : '');
  const request: ActionRequest = {
    kind: 'accept',
    itemId: item.id,
    body: {
      // Only what differs from the default, so "Same as:" stays short.
      ...(ownerChanged && owner !== '' && { owner }),
      ...(item.lane === null && { lane }),
      ...(item.lane !== null && lane !== item.lane && { lane }),
    },
  };

  return (
    <ActionForm
      title="Accept as a task"
      submit="Make it a task"
      snapshot={snapshot}
      request={request}
      note={`The task says it was ${memberName(snapshot, item.from)}'s idea, and the report counts it.`}
      onClose={onClose}
    >
      <p className="dialog-lead">{item.title}</p>
      <Field label="Lane">
        <select value={lane} onChange={(event) => setLane(event.target.value)} required>
          {snapshot.lanes.map((option) => (
            <option key={option.id} value={option.id}>
              {option.id}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Who builds it">
        <select value={owner} onChange={(event) => setOwner(event.target.value)}>
          <option value="">Nobody yet: anyone in the lane can start it</option>
          {snapshot.members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
              {member.id === item.from ? ' (their idea)' : ''}
            </option>
          ))}
        </select>
      </Field>
    </ActionForm>
  );
}

export function DeclineDialog({ snapshot, item, onClose }: ItemProps) {
  const [reason, setReason] = useState('');
  const request: ActionRequest = {
    kind: 'decline',
    itemId: item.id,
    body: { ...(reason.trim() !== '' && { reason }) },
  };
  const theirs = snapshot.me?.id === item.from;

  return (
    <ActionForm
      title={theirs ? 'Withdraw your item' : 'Decline'}
      submit={theirs ? 'Withdraw it' : 'Decline it'}
      snapshot={snapshot}
      request={request}
      onClose={onClose}
    >
      <p className="dialog-lead">{item.title}</p>
      <Field
        label="Why"
        optional
        hint={
          theirs
            ? 'Goes in the commit message.'
            : `Goes in the commit message, so ${memberName(snapshot, item.from)} knows why.`
        }
      >
        <textarea
          className="prose-input"
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={theirs ? '' : 'Arjun already built this in T-014.'}
        />
      </Field>
    </ActionForm>
  );
}
