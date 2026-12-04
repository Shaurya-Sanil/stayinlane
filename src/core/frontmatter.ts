// Markdown files with a YAML header, like tasks and contracts:
//
//   ---
//   id: T-012
//   title: Login page
//   ---
//   Goal: ...
//
// The header ("frontmatter") is machine data; the body is for humans and AIs.

import { LanesError } from './errors.js';
import { asObject, parseYaml, stringifyYaml, type YamlObject } from './yaml-io.js';
import { normalizeText, withTrailingNewline } from './text.js';

export interface Frontmatter {
  data: YamlObject;
  body: string;
}

export function parseFrontmatter(text: string, file: string): Frontmatter {
  const normalized = normalizeText(text);
  const missingHeader = new LanesError(
    `${file} doesn't start with a "---" header.`,
    `make the first line of ${file} "---", then the fields, then another "---" line`,
  );

  if (!normalized.startsWith('---\n')) {
    throw missingHeader;
  }
  const end = normalized.indexOf('\n---', 3);
  if (end === -1) {
    throw missingHeader;
  }

  const yamlText = normalized.slice(4, end + 1);
  // Skip the closing "---" line; whatever follows is the body.
  const afterHeader = normalized.indexOf('\n', end + 1);
  const body = afterHeader === -1 ? '' : normalized.slice(afterHeader + 1);

  const data = asObject(parseYaml(yamlText, file) ?? {}, { file });
  return { data, body: body.trim() };
}

/** Writes a header and body. Fields set to undefined are left out. */
export function stringifyFrontmatter(data: YamlObject, body: string): string {
  const defined = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
  const header = stringifyYaml(defined);
  const trimmedBody = body.trim();
  return withTrailingNewline(`---\n${header}---\n${trimmedBody}`);
}
