// Text templates live in the templates/ folder as plain files, so anyone can
// improve the wording without touching code. "{{name}}" marks a value we fill in.

import { readFileSync } from 'node:fs';
import { normalizeText } from './text.js';

// This file runs from dist/core/ (built) or src/core/ (tests): both are two
// folders below the project root, where templates/ lives.
const TEMPLATE_DIR = new URL('../../templates/', import.meta.url);

export function fillTemplate(name: string, values: Record<string, string> = {}): string {
  const text = normalizeText(readFileSync(new URL(name, TEMPLATE_DIR), 'utf8'));
  return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      // A bug in our code, not something a user can fix.
      throw new Error(`template ${name} needs a value for {{${key}}}`);
    }
    return value;
  });
}
