// The updates on the board: the same text as `update`, yours since your last
// one, everyone's for the last 24 hours, and only people with news.

import { describe, expect, it } from 'vitest';
import { teamUpdates, yourUpdate } from '../src/web/lib/updates.js';
import { campusEats, hoursAgo, NOW, task } from './helpers/campus-eats.js';

function team(lastUpdateAt: string | null = null) {
  const snapshot = campusEats([
    task('T-001', { title: 'Menu page', owner: 'riya', state: 'done' }),
    task('T-002', {
      title: 'Orders API',
      lane: 'api',
      owner: 'arjun',
      state: 'in-progress',
      // Open for days without a commit: not news.
      lastCommitAt: hoursAgo(80),
      lastCommitSubject: 'T-002: routes',
    }),
  ]);
  snapshot.lastUpdateAt = lastUpdateAt;
  if (snapshot.report !== null) {
    snapshot.report.taskDates = [{ id: 'T-001', startedAt: null, doneAt: hoursAgo(3) }];
  }
  return snapshot;
}

describe('yourUpdate', () => {
  it('starts from your last update, like the terminal', () => {
    const first = yourUpdate(team(), NOW);
    expect(first?.text.split('\n')).toEqual([
      'Riya Sharma (web), update for Campus Eats in the last 24 hours:',
      '- Done: T-001 Menu page.',
    ]);
    // After an update 2 hours ago, the menu page is old news.
    const later = yourUpdate(team(hoursAgo(2)), NOW);
    expect(later?.update.done).toEqual([]);
    expect(later?.text).toContain('- Nothing finished or in progress yet.');
  });

  it('is nothing on the site, which has no "you"', () => {
    const site = { ...team(), me: null, mode: 'site' as const };
    expect(yourUpdate(site, NOW)).toBeNull();
  });
});

describe('teamUpdates', () => {
  it('shows people with news, names the rest, and joins the news for Copy all', () => {
    const { news, quiet, all } = teamUpdates(team(), NOW);
    expect(news.map((shown) => shown.update.member.id)).toEqual(['riya']);
    expect(quiet).toEqual(['Shaurya', 'Arjun Mehta']);
    expect(all).toBe(news[0]?.text);
  });

  it("counts a commit in the window as news, even when nothing's finished", () => {
    const snapshot = team();
    const orders = snapshot.tasks[1];
    if (orders !== undefined) {
      orders.lastCommitAt = hoursAgo(1);
    }
    const { news, all } = teamUpdates(snapshot, NOW);
    expect(news.map((shown) => shown.update.member.id)).toEqual(['riya', 'arjun']);
    expect(all.split('\n\n')).toHaveLength(2);
    expect(all).toContain('- Now: T-002 Orders API (last commit "T-002: routes", 1h ago).');
  });
});
