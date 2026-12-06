// `report --out <file>`: saves a report as a UTF-8 file with LF line endings.
//
// Why not "report --md > report.md"? In Windows PowerShell, ">" saves text as
// UTF-16, which many editors and websites can't read. Writing the file here
// avoids that. The first line marks the file as made by report, so running it
// again may replace the file, but a file someone wrote by hand is never touched.

import { readFile, writeFile } from 'node:fs/promises';
import { LanesError } from './errors.js';

/** An HTML comment: invisible when the markdown is shown on GitHub. */
export const REPORT_MARKER =
  '<!-- Made by stayonlane report. Running it again replaces this file. -->';

/**
 * Writes the markdown to `file`, after the marker line.
 * `shownAs` is the name as the person typed it, for the error.
 */
export async function writeReportFile(
  file: string,
  markdown: string,
  shownAs: string,
): Promise<void> {
  const existing = await readExisting(file, shownAs);
  if (existing !== null && firstLine(existing) !== REPORT_MARKER) {
    throw new LanesError(
      `${shownAs} already exists and report didn't make it, so it wasn't replaced.`,
      `pick another name for --out, or delete ${shownAs} first`,
    );
  }
  const body = markdown.replace(/\r\n/g, '\n').trimEnd();
  await writeFile(file, `${REPORT_MARKER}\n\n${body}\n`, 'utf8');
}

async function readExisting(file: string, shownAs: string): Promise<string | null> {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return null;
    }
    if (code === 'EISDIR') {
      throw new LanesError(`${shownAs} is a folder.`, 'give --out a file name, e.g. report.md');
    }
    throw error;
  }
}

/** The first line, ignoring a byte-order mark and Windows line endings. */
function firstLine(text: string): string {
  return text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? '';
}
