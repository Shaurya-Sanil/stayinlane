// The page's icons, drawn once in one stroke weight so they look like one
// set. They take the color of the text around them (currentColor) and are
// hidden from screen readers: the words next to them say the same thing.

import type { ReactNode } from 'react';

function Icon({ children, size = 16 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Someone worked in a lane they don't own. */
export function CrossingIcon() {
  return (
    <Icon>
      <path d="M8 2.2 14.3 13.3H1.7Z" />
      <path d="M8 6.4v3.2" />
      <path d="M8 11.6v.1" />
    </Icon>
  );
}

/** A task has gone quiet: no commits for a while. */
export function QuietIcon() {
  return (
    <Icon>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.8V8l2.2 1.6" />
    </Icon>
  );
}

/** Ideas and requests waiting in the inbox. */
export function RequestIcon() {
  return (
    <Icon>
      <path d="M2 9.5 3.8 3h8.4L14 9.5V13H2Z" />
      <path d="M2 9.5h3.5l1 1.5h3l1-1.5H14" />
    </Icon>
  );
}

/** A contract between lanes: drawn as a metro interchange, two linked rings. */
export function InterchangeIcon() {
  return (
    <Icon>
      <circle cx="5.2" cy="8" r="3.2" />
      <circle cx="10.8" cy="8" r="3.2" />
    </Icon>
  );
}

/** Close a panel, a dialog or a message. */
export function CloseIcon() {
  return (
    <Icon>
      <path d="M4 4l8 8M12 4l-8 8" />
    </Icon>
  );
}

export function PlusIcon() {
  return (
    <Icon>
      <path d="M8 3v10M3 8h10" />
    </Icon>
  );
}

/** The Lines view: lanes as lines with stations. */
export function LinesIcon() {
  return (
    <Icon>
      <path d="M1.5 4.5h13M1.5 11.5h13" />
      <circle cx="6" cy="4.5" r="1.6" fill="currentColor" />
      <circle cx="10.5" cy="11.5" r="1.6" fill="currentColor" />
    </Icon>
  );
}

/** The Tiles view: one panel per lane. */
export function TilesIcon() {
  return (
    <Icon>
      <rect x="2" y="2" width="5" height="5" rx="0.5" />
      <rect x="9" y="2" width="5" height="5" rx="0.5" />
      <rect x="2" y="9" width="5" height="5" rx="0.5" />
      <rect x="9" y="9" width="5" height="5" rx="0.5" />
    </Icon>
  );
}

/**
 * stayonlane's mark: one line with three stations, done, here and next.
 * The same marks the Lanes page uses for task states.
 */
export function Mark() {
  return (
    <svg className="mark" width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
      <path d="M3 8h24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="5" cy="8" r="3.2" fill="currentColor" />
      <circle cx="15" cy="8" r="4.6" fill="var(--shell)" stroke="currentColor" strokeWidth="2.6" />
      <circle cx="25" cy="8" r="2.8" fill="var(--shell)" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
