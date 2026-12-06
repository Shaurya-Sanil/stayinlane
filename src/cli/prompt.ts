// Asking the user questions. We only ask when a person is at the keyboard:
// when an AI agent or a script runs us, there's no one to answer, so every
// question also has a flag (e.g. --project) and the command uses that instead.

import { createInterface } from 'node:readline/promises';
import { dim, question as styleQuestion } from './style.js';

/** True when both input and output are a real terminal (not a pipe, an AI tool, or CI). */
export function canAsk(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

/** Asks a question. An empty answer means `fallback`. */
export async function ask(question: string, fallback = ''): Promise<string> {
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  try {
    // On a terminal the question is bold and its hints are dim (./style.ts).
    const hint = fallback === '' ? '' : dim(` [${fallback}]`);
    const answer = await reader.question(`${styleQuestion(question)}${hint}: `);
    return answer.trim() === '' ? fallback : answer.trim();
  } finally {
    reader.close();
  }
}

/** Asks a yes/no question. Anything but "y" or "yes" counts as no. */
export async function confirm(question: string): Promise<boolean> {
  const answer = await ask(`${question} (y/N)`);
  return /^y(es)?$/i.test(answer);
}
