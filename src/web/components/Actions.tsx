// Runs the page's actions (docs/SPEC.md section 12.3), one at a time, and
// shows what happened in a box at the bottom of the page: the result in the
// CLI's words, or the error with its fix.

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Snapshot } from '../../core/snapshot-types.js';
import type { ActionResult } from '../../ui/api-types.js';
import type { ActionRequest } from '../lib/actions.js';
import { ApiError, postAction } from '../lib/api.js';
import { capitalize } from '../lib/board-view.js';
import { Fix } from './bits.js';
import { CloseIcon } from './icons.js';

interface Actions {
  /**
   * Sends an action and resolves to its error, or null if it worked. With
   * `quiet`, a failure isn't shown at the bottom: a form shows it itself.
   */
  run(request: ActionRequest, options?: { quiet?: boolean }): Promise<ApiError | null>;
  /** The action running right now. Every button waits until it's finished. */
  running: ActionRequest | null;
}

const ActionsContext = createContext<Actions>({
  run: () => Promise.resolve(null),
  running: null,
});

export function useActions(): Actions {
  return useContext(ActionsContext);
}

type Message = { kind: 'result'; result: ActionResult } | { kind: 'error'; error: ApiError };

interface ProviderProps {
  children: ReactNode;
  /** Shows the board the server sent back after an action. */
  onSnapshot(snapshot: Snapshot): void;
  onReload(): void;
}

export function ActionsProvider({ children, onSnapshot, onReload }: ProviderProps) {
  const [running, setRunning] = useState<ActionRequest | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const run = useCallback(
    async (request: ActionRequest, options: { quiet?: boolean } = {}) => {
      setRunning(request);
      setMessage(null);
      try {
        const reply = await postAction(request);
        onSnapshot(reply.snapshot);
        setMessage({ kind: 'result', result: reply.result });
        return null;
      } catch (error) {
        const problem =
          error instanceof ApiError ? error : new ApiError(String(error), 'reload the page');
        if (!options.quiet) {
          setMessage({ kind: 'error', error: problem });
        }
        // It may have changed something before it failed, like switching branches.
        onReload();
        return problem;
      } finally {
        setRunning(null);
      }
    },
    [onSnapshot, onReload],
  );

  const value = useMemo(() => ({ run, running }), [run, running]);
  return (
    <ActionsContext.Provider value={value}>
      {children}
      {message && <MessageBox message={message} onClose={() => setMessage(null)} />}
    </ActionsContext.Provider>
  );
}

function MessageBox({ message, onClose }: { message: Message; onClose(): void }) {
  const failed = message.kind === 'error';
  return (
    <div className={failed ? 'toast toast-error' : 'toast'} role={failed ? 'alert' : 'status'}>
      <div className="toast-body">
        {failed ? (
          <>
            <p className="toast-title">{capitalize(message.error.message)}</p>
            <Fix fix={message.error.fix} />
          </>
        ) : (
          <ResultText result={message.result} />
        )}
      </div>
      <button type="button" className="icon-button" aria-label="Dismiss" onClick={onClose}>
        <CloseIcon />
      </button>
    </div>
  );
}

function ResultText({ result }: { result: ActionResult }) {
  return (
    <>
      <p className="toast-title">{result.message}</p>
      {result.details.length > 0 && (
        <ul className="toast-details">
          {result.details.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {result.warnings.map((warning) => (
        <div key={warning.message} className="toast-warning">
          <p>{warning.message}</p>
          {warning.fix && <Fix fix={warning.fix} />}
        </div>
      ))}
      {result.link && (
        <a
          className="button button-primary"
          href={result.link.url}
          target="_blank"
          rel="noreferrer"
        >
          {result.link.label}
        </a>
      )}
    </>
  );
}
