// Talks to the `stayinlane ui` server. The server writes a secret token into
// the page (a <meta> tag), and every request sends it back: that proves the
// request comes from this page, not from another website (SPEC section 12.4).

import type { Snapshot } from '../../core/snapshot-types.js';

/** A problem the server explained, with its fix (like the CLI's Error: / Fix:). */
export class ApiError extends Error {
  readonly fix: string;

  constructor(message: string, fix: string) {
    super(message);
    this.fix = fix;
  }
}

function token(): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="stayinlane-token"]');
  return meta?.content ?? '';
}

export async function fetchSnapshot(): Promise<Snapshot> {
  return request<Snapshot>('./api/snapshot');
}

async function request<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { 'X-Stayinlane-Token': token() } });
  } catch {
    throw new ApiError(
      "can't reach stayinlane (did `stayinlane ui` stop?).",
      'run `stayinlane ui` again',
    );
  }
  const body = (await response.json()) as unknown;
  if (!response.ok) {
    const problem = body as { error?: string; fix?: string };
    throw new ApiError(problem.error ?? 'the request failed.', problem.fix ?? 'reload the page');
  }
  return body as T;
}
