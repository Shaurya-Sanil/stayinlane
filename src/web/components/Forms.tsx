// The leader's forms: new task, add member, add lane (docs/SPEC.md section
// 12.3). Each shows the command it's the same as, updated as you type, and
// keeps its error inside the form so you can correct what you typed.

import { useState, type FormEvent, type ReactNode } from 'react';
import type { Snapshot } from '../../core/snapshot-types.js';
import { isRunning, sameAs, splitList, splitTaskIds, type ActionRequest } from '../lib/actions.js';
import type { ApiError } from '../lib/api.js';
import { capitalize } from '../lib/board-view.js';
import { useActions } from './Actions.js';
import { CliText, Fix, SameAs } from './bits.js';
import { Dialog } from './Dialog.js';

export interface FormProps {
  snapshot: Snapshot;
  onClose(): void;
}

/** `lane`: the lane to start with, when the dialog opens from that lane. */
export function NewTaskDialog({
  snapshot,
  onClose,
  lane: startLane,
}: FormProps & { lane?: string }) {
  const [title, setTitle] = useState('');
  const [lane, setLane] = useState(startLane ?? snapshot.lanes[0]?.id ?? '');
  const [owner, setOwner] = useState('');
  const [goal, setGoal] = useState('');
  const [depends, setDepends] = useState('');
  const request: ActionRequest = {
    kind: 'new-task',
    body: {
      title,
      lane,
      ...(owner !== '' && { owner }),
      ...(goal.trim() !== '' && { goal }),
      dependsOn: splitTaskIds(depends),
    },
  };

  return (
    <ActionForm
      title="New task"
      submit="Create task"
      snapshot={snapshot}
      request={request}
      onClose={onClose}
    >
      <Field label="Title" hint="Short, like a to-do item.">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={80}
          placeholder="Login page"
        />
      </Field>
      <Field label="Lane" hint="The part of the code it belongs to.">
        <select value={lane} onChange={(event) => setLane(event.target.value)} required>
          {snapshot.lanes.map((option) => (
            <option key={option.id} value={option.id}>
              {option.id}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Owner">
        <select value={owner} onChange={(event) => setOwner(event.target.value)}>
          <option value="">Nobody yet: anyone in the lane can start it</option>
          {snapshot.members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Goal" optional hint="One sentence on what it delivers.">
        <input
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
          placeholder="Email and password login form."
        />
      </Field>
      <Field label="Depends on" optional hint="Tasks that must be finished first.">
        <input
          value={depends}
          onChange={(event) => setDepends(event.target.value)}
          placeholder="T-001, T-002"
        />
      </Field>
    </ActionForm>
  );
}

export function AddMemberDialog({ snapshot, onClose }: FormProps) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [github, setGithub] = useState('');
  const [leader, setLeader] = useState(false);
  const request: ActionRequest = {
    kind: 'add-member',
    body: { id, name, ...(github.trim() !== '' && { github }), leader },
  };

  return (
    <ActionForm
      title="Add member"
      submit="Add member"
      snapshot={snapshot}
      request={request}
      onClose={onClose}
      note={`They link their own git email by running \`${snapshot.command} join\`.`}
    >
      <Field label="Name">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          placeholder="Riya Sharma"
        />
      </Field>
      <Field label="Id" hint="Short and lowercase, used in commands and files.">
        <input
          value={id}
          onChange={(event) => setId(event.target.value)}
          required
          placeholder="riya"
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <Field label="GitHub username" optional>
        <input
          value={github}
          onChange={(event) => setGithub(event.target.value)}
          placeholder="riya-s"
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <label className="check">
        <input
          type="checkbox"
          checked={leader}
          onChange={(event) => setLeader(event.target.checked)}
        />
        Leader (can add tasks, members and lanes)
      </label>
    </ActionForm>
  );
}

export function AddLaneDialog({ snapshot, onClose }: FormProps) {
  const [id, setId] = useState('');
  const [paths, setPaths] = useState('');
  const [owners, setOwners] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const request: ActionRequest = {
    kind: 'add-lane',
    body: { id, paths: splitList(paths), owners, ...(notes.trim() !== '' && { notes }) },
  };
  const toggleOwner = (memberId: string, on: boolean) =>
    // Kept in team.yml's member order, so the command reads the same way every time.
    setOwners(
      snapshot.members
        .map((member) => member.id)
        .filter((candidate) => (candidate === memberId ? on : owners.includes(candidate))),
    );

  return (
    <ActionForm
      title="Add lane"
      submit="Add lane"
      snapshot={snapshot}
      request={request}
      onClose={onClose}
    >
      <Field label="Id" hint="Short and lowercase, like auth or ui.">
        <input
          value={id}
          onChange={(event) => setId(event.target.value)}
          required
          placeholder="auth"
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <Field
        label="Paths"
        hint="The files that belong to it, one per line. ** means every file below."
      >
        <textarea
          value={paths}
          onChange={(event) => setPaths(event.target.value)}
          required
          rows={3}
          placeholder={'src/auth/**\nserver/auth/**'}
          spellCheck={false}
        />
      </Field>
      <fieldset className="field">
        <legend>Owners</legend>
        <div className="check-list">
          {snapshot.members.map((member) => (
            <label key={member.id} className="check">
              <input
                type="checkbox"
                checked={owners.includes(member.id)}
                onChange={(event) => toggleOwner(member.id, event.target.checked)}
              />
              {member.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Notes" optional hint="A sentence or two for AIs working in this lane.">
        <input
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Use the useAuth() hook for all session access."
        />
      </Field>
    </ActionForm>
  );
}

// ---------------------------------------------------------------------------
// Shared parts

export function Field({
  label,
  hint,
  optional = false,
  children,
}: {
  label: string;
  hint?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {optional && <span className="muted"> (optional)</span>}
      </span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export interface ActionFormProps extends FormProps {
  title: string;
  submit: string;
  request: ActionRequest;
  /** A line under the fields, e.g. what happens next. */
  note?: string;
  children: ReactNode;
}

export function ActionForm({
  title,
  submit,
  snapshot,
  request,
  note,
  onClose,
  children,
}: ActionFormProps) {
  const { run, running } = useActions();
  const [error, setError] = useState<ApiError | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = await run(request, { quiet: true });
    if (problem === null) {
      onClose(); // What happened shows at the bottom of the page.
    } else {
      setError(problem);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="form" onSubmit={(event) => void onSubmit(event)}>
        {children}
        {note && (
          <p className="muted small">
            <CliText text={note} />
          </p>
        )}
        <SameAs command={sameAs(snapshot.command, request)} />
        {error && (
          <div className="form-error" role="alert">
            <p>{capitalize(error.message)}</p>
            <Fix fix={error.fix} />
          </div>
        )}
        <div className="form-buttons">
          <button type="button" className="button button-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={running !== null}>
            {isRunning(running, request) ? 'Working...' : submit}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
