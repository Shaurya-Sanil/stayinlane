// Color for the terminal (docs/SPEC.md section 7). People skim, so the lines
// that matter get color: what went wrong (red), what might be wrong (yellow),
// and above all what *you* have to do next (cyan), plus success in green.
//
// Node's built-in util.styleText adds the color codes only when the stream
// is a real terminal, and it respects NO_COLOR, NODE_DISABLE_COLORS and
// FORCE_COLOR. So AI tools, pipes and CI get exactly the plain text, and
// the same number of tokens, as before. No dependency needed.

import { styleText } from 'node:util';
import type { TextStyle } from '../core/text.js';

type Format = Parameters<typeof styleText>[0];

/** Where a line is going: stdout for normal output, stderr for errors and warnings. */
export type Out = NodeJS.WriteStream;

interface Label {
  label: string;
  format: Format;
  /** How to show the rest of the line, e.g. the command after "Fix:". */
  rest?: Format;
}

// The labels a line can start with. The order matters only for labels that
// share a beginning: "Next steps:" must be tried before "Next:".
const LABELS: Label[] = [
  { label: 'Error:', format: ['bold', 'red'] },
  { label: 'Warning:', format: ['bold', 'yellow'] },
  { label: 'Fix:', format: ['bold', 'cyan'], rest: 'bold' },
  { label: 'Next steps:', format: ['bold', 'cyan'] },
  { label: 'Next:', format: ['bold', 'cyan'], rest: 'bold' },
  { label: 'Then:', format: ['bold', 'cyan'], rest: 'bold' },
  { label: 'OK:', format: ['bold', 'green'] },
];

/** Colors `text` for `stream`, or returns it unchanged where color isn't wanted. */
export function color(format: Format, text: string, stream: Out = process.stdout): string {
  if (text === '') {
    return text;
  }
  // styleText checks the stream (a terminal?) and the environment variables.
  return styleText(format, text, { stream });
}

/**
 * Colors the label at the start of each line ("Error:", "Fix:", "Next:"...).
 * Everything else stays as it is, so the text itself never changes.
 */
export function paint(text: string, stream: Out = process.stdout): string {
  return text
    .split('\n')
    .map((line) => paintLine(line, stream))
    .join('\n');
}

function paintLine(line: string, stream: Out): string {
  const match = LABELS.find(({ label }) => line.startsWith(label));
  if (!match) {
    return line;
  }
  const rest = line.slice(match.label.length);
  return (
    color(match.format, match.label, stream) +
    (match.rest ? leadingSpace(rest) + color(match.rest, rest.trimStart(), stream) : rest)
  );
}

function leadingSpace(text: string): string {
  return text.slice(0, text.length - text.trimStart().length);
}

/** A line that says something worked. */
export function success(text: string, stream: Out = process.stdout): string {
  return color('green', text, stream);
}

/** A heading, e.g. "In progress (2)" on the board. */
export function heading(text: string, stream: Out = process.stdout): string {
  return color('bold', text, stream);
}

/** Something less important, e.g. a hint or "(optional)". */
export function dim(text: string, stream: Out = process.stdout): string {
  return color('dim', text, stream);
}

/**
 * A question: the question in bold, and a hint at its end, in parentheses
 * like "(y/N)" or "(Enter to skip)", dimmed.
 */
export function question(text: string, stream: Out = process.stdout): string {
  const hint = /\s(\([^()]*\))$/.exec(text);
  if (!hint) {
    return color('bold', text, stream);
  }
  const main = text.slice(0, hint.index);
  return `${color('bold', main, stream)} ${dim(hint[1] ?? '', stream)}`;
}

/** The markup core renderers use (core/text.ts), as terminal color for `stream`. */
export function terminalStyle(stream: Out = process.stdout): TextStyle {
  return {
    heading: (text) => heading(text, stream),
    warning: (text) => color('yellow', text, stream),
    dim: (text) => dim(text, stream),
  };
}
