import { describe, expect, it } from 'vitest';
import { MIN_NODE_VERSION, isNodeSupported, nodeVersionError } from '../src/cli/node-version.js';

describe('isNodeSupported', () => {
  it('accepts the minimum version exactly', () => {
    expect(isNodeSupported(MIN_NODE_VERSION)).toBe(true);
  });

  it.each(['22.20.1', '22.21.0', '24.0.0', 'v24.19.0', '26.3.1', '27.0.0-nightly20261201'])(
    'accepts newer version %s',
    (version) => {
      expect(isNodeSupported(version)).toBe(true);
    },
  );

  // 22.2.0 is the important one: compared as text, "22.2" would look newer than "22.20".
  it.each(['22.19.9', '22.2.0', '20.19.0', '18.17.0', 'v16.20.2'])(
    'rejects older version %s',
    (version) => {
      expect(isNodeSupported(version)).toBe(false);
    },
  );

  it('lets an unreadable version run instead of blocking it', () => {
    expect(isNodeSupported('banana')).toBe(true);
  });
});

describe('nodeVersionError', () => {
  it('says what is wrong and exactly how to fix it', () => {
    expect(nodeVersionError('18.17.0')).toBe(
      'Error: stayinlane needs Node.js 22.20.0 or newer, but this computer has 18.17.0.\n' +
        'Fix: install the LTS version from https://nodejs.org, then open a new terminal.\n',
    );
  });
});
