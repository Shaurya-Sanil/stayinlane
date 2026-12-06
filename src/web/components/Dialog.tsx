// A box over the page for a form. It's the browser's own <dialog>: while it's
// open, keyboard focus stays inside it, and Escape closes it.

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CloseIcon } from './icons.js';

interface Props {
  title: string;
  onClose(): void;
  children: ReactNode;
}

export function Dialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const before = document.activeElement;
    // In development React runs this twice; it's already open the second time.
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      // The browser would focus the close button (the first one it finds);
      // the first field is where you want to type.
      dialog.current.querySelector<HTMLElement>('input, select, textarea')?.focus();
    }
    // Leaving the page removes the dialog; focus goes back to the button that opened it.
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape: let React close it, so the page and the box agree.
        event.preventDefault();
        onClose();
      }}
    >
      <header className="dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>
      {children}
    </dialog>
  );
}
