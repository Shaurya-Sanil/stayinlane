// Every problem a user can fix is a LanesError: it carries a plain-words
// message *and* the exact fix. The CLI prints them as:
//   Error: <message>
//   Fix: <fix>
// Core code throws these; it never prints or exits by itself.

export class LanesError extends Error {
  readonly fix: string;

  constructor(message: string, fix: string) {
    super(message);
    this.name = 'LanesError';
    this.fix = fix;
  }
}

/** The command was called the wrong way (unknown flag, missing argument). Exit code 2. */
export class UsageError extends LanesError {
  constructor(message: string, fix: string) {
    super(message, fix);
    this.name = 'UsageError';
  }
}
