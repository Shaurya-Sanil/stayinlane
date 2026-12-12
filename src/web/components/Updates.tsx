// "Your update for the group" (My work) and "Updates, last 24 hours" (Team):
// each shown as it will be pasted, with a Copy button (docs/SPEC.md 15.4).

import type { Snapshot } from '../../core/snapshot-types.js';
import { teamUpdates, yourUpdate } from '../lib/updates.js';
import { CopyButton, SameAs } from './bits.js';

export function YourUpdate({ snapshot }: { snapshot: Snapshot }) {
  const shown = yourUpdate(snapshot);
  if (shown === null) {
    return null;
  }
  return (
    <section className="card-section update-card" aria-labelledby="your-update-title">
      <div className="update-top">
        <h2 id="your-update-title">Your update for the group</h2>
        <CopyButton text={shown.text} label="Copy" />
      </div>
      <pre className="update-text">{shown.text}</pre>
      <p className="muted small">
        Paste it into your group chat. Your AI runs the same command when a task is done, and your
        next update starts from then.
      </p>
      <SameAs command={`${snapshot.command} update`} />
    </section>
  );
}

export function TeamUpdatesSection({ snapshot }: { snapshot: Snapshot }) {
  const { news, quiet, all } = teamUpdates(snapshot);
  return (
    <section aria-labelledby="updates-title">
      <div className="section-head">
        <h2 id="updates-title" className="section-title">
          Updates, last 24 hours
        </h2>
        {news.length > 0 && <CopyButton text={all} label="Copy all" />}
      </div>
      {news.length > 0 ? (
        <ul className="update-grid">
          {news.map(({ update, text }) => (
            <li key={update.member.id}>
              <pre className="update-text">{text}</pre>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nobody finished a task or committed in the last 24 hours.</p>
      )}
      {news.length > 0 && quiet.length > 0 && (
        <p className="muted small">Nothing new from {joinNames(quiet)}.</p>
      )}
    </section>
  );
}

/** "Arjun", "Arjun and Riya", "Abhi, Arjun and Riya". */
function joinNames(names: string[]): string {
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
