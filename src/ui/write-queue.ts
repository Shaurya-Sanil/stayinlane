// Runs jobs one at a time, in the order they arrive. The page's buttons
// commit and push; two at once (a double click, two tabs) could race for the
// same git lock, so each waits for the one before it.

export class WriteQueue {
  /** Settles when the last job queued so far has finished, failed or not. */
  private last: Promise<unknown> = Promise.resolve();

  run<T>(job: () => Promise<T>): Promise<T> {
    const result = this.last.then(job);
    // A failed job mustn't stop the ones after it (its caller gets the error).
    this.last = result.catch(() => undefined);
    return result;
  }

  /** Resolves once every job queued so far has finished. */
  idle(): Promise<void> {
    return this.last.then(() => undefined);
  }
}
