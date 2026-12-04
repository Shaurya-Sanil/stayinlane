// Reading and writing YAML, plus friendly helpers for pulling fields out of it.
// We use the `yaml` package because it understands any YAML a human writes
// by hand, and it can edit a file while keeping the human's comments.

import { Document, parse, parseDocument, visit } from 'yaml';
import { LanesError } from './errors.js';
import { normalizeText } from './text.js';

/** Options that keep our YAML output compact and stable: no line wrapping, `[a, b]` lists. */
const OUTPUT_OPTIONS = { lineWidth: 0, flowCollectionPadding: false } as const;

/** Parses YAML text, turning syntax errors into a message that names the file. */
export function parseYaml(text: string, file: string): unknown {
  try {
    return parse(normalizeText(text));
  } catch (error) {
    const reason = error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error);
    throw new LanesError(
      `${file} isn't valid YAML: ${reason}`,
      `fix that line in ${file} (YAML uses "key: value" lines and 2-space indentation)`,
    );
  }
}

/**
 * Builds a YAML node where every list is written inline (`[a, b]`).
 * Inline lists are shorter, which keeps files cheap for AI context.
 */
export function inlineListsNode(doc: Document, value: unknown) {
  const node = doc.createNode(value);
  visit(node, {
    Seq(_key, seq) {
      seq.flow = true;
    },
  });
  return node;
}

/**
 * Turns a plain object into YAML text with inline lists and keys in the given
 * order. Keys whose value is undefined are left out.
 */
export function stringifyYaml(value: Record<string, unknown>): string {
  const defined = Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  );
  const doc = new Document();
  doc.contents = inlineListsNode(doc, defined);
  return doc.toString(OUTPUT_OPTIONS);
}

/** One value as inline YAML, quoted only if needed: "Campus Eats" -> Campus Eats, [a, b] -> [a, b]. */
export function yamlInline(value: unknown): string {
  const doc = new Document();
  doc.contents = inlineListsNode(doc, value);
  return doc.toString(OUTPUT_OPTIONS).trimEnd();
}

/**
 * Edits existing YAML text without losing the comments and layout a human
 * wrote. `edit` changes the document in place; we return the new text.
 */
export function editYaml(text: string, file: string, edit: (doc: Document) => void): string {
  const doc = parseDocument(normalizeText(text));
  if (doc.errors.length > 0) {
    // Same friendly message as parseYaml.
    parseYaml(text, file);
  }
  edit(doc);
  return doc.toString(OUTPUT_OPTIONS);
}

// ---------------------------------------------------------------------------
// Field helpers. Each one checks one field and, if it's wrong, explains where
// and shows an example of a correct line.

export type YamlObject = Record<string, unknown>;

/** Where a field lives, used to write good error messages. */
export interface FieldContext {
  file: string;
  /** Extra location inside the file, e.g. 'lane "auth"'. */
  where?: string;
}

function location(context: FieldContext): string {
  return context.where ? `${context.file} (${context.where})` : context.file;
}

function fieldError(context: FieldContext, key: string, problem: string, example: string) {
  return new LanesError(
    `${location(context)}: "${key}" ${problem}.`,
    `edit ${context.file} so it has a line like: ${example}`,
  );
}

/** Checks that a parsed YAML value is a "key: value" map. */
export function asObject(value: unknown, context: FieldContext): YamlObject {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new LanesError(
      `${location(context)} should be a list of "key: value" lines, but it isn't.`,
      `compare ${context.file} with the example in docs/SPEC.md section 2`,
    );
  }
  return value as YamlObject;
}

export function requireString(
  object: YamlObject,
  key: string,
  context: FieldContext,
  example: string,
): string {
  const value = object[key];
  if (value === undefined || value === null || value === '') {
    throw fieldError(context, key, 'is missing', example);
  }
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw fieldError(context, key, 'should be plain text', example);
  }
  return String(value).trim();
}

export function optionalString(
  object: YamlObject,
  key: string,
  context: FieldContext,
  example: string,
): string | undefined {
  const value = object[key];
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  return requireString(object, key, context, example);
}

/**
 * Reads a list of strings. A single value is accepted as a one-item list,
 * because people often write `owners: riya` instead of `owners: [riya]`.
 */
export function stringList(
  object: YamlObject,
  key: string,
  context: FieldContext,
  example: string,
  required = false,
): string[] {
  const value = object[key];
  if (value === undefined || value === null) {
    if (required) {
      throw fieldError(context, key, 'is missing', example);
    }
    return [];
  }
  const items = Array.isArray(value) ? value : [value];
  const result = items.map((item) => {
    if (typeof item !== 'string' && typeof item !== 'number') {
      throw fieldError(context, key, 'should be a list of plain values', example);
    }
    return String(item).trim();
  });
  if (required && result.length === 0) {
    throw fieldError(context, key, 'needs at least one value', example);
  }
  return result;
}

export function optionalBoolean(
  object: YamlObject,
  key: string,
  context: FieldContext,
  example: string,
): boolean | undefined {
  const value = object[key];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'boolean') {
    throw fieldError(context, key, 'should be true or false', example);
  }
  return value;
}

/** Ids (members, lanes) are lowercase letters, digits and dashes, so they're safe in file names. */
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export function checkId(id: string, what: string, context: FieldContext, example: string): string {
  if (!ID_PATTERN.test(id)) {
    throw new LanesError(
      `${location(context)}: ${what} "${id}" can only use lowercase letters, digits and dashes.`,
      `rename it, for example: ${example}`,
    );
  }
  return id;
}
