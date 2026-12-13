// Plain functions: no Vue, no store, no network. Each test passes a fixed
// "now" so results don't depend on the day the tests run.
import { describe, expect, test } from 'vitest';
import {
  advanceLabel,
  daysUntil,
  dueState,
  formatDate,
  nextStatus,
  priorityLevel,
  todayIso,
} from '@/utils/orders';
import { makeOrder } from '../helpers/orders';

// 10 Dec 2026, late evening (months count from 0), to check that the
// time of day doesn't change which calendar day it is.
const NOW = new Date(2026, 11, 10, 23, 30);

describe('status flow', () => {
  test('nextStatus moves Pending -> In Progress -> Completed, then stops', () => {
    expect(nextStatus('Pending')).toBe('In Progress');
    expect(nextStatus('In Progress')).toBe('Completed');
    expect(nextStatus('Completed')).toBeNull();
  });

  test('advanceLabel gives the button text for each step', () => {
    expect(advanceLabel('Pending')).toBe('Start');
    expect(advanceLabel('In Progress')).toBe('Complete');
    expect(advanceLabel('Completed')).toBeNull();
  });
});

describe('priorityLevel', () => {
  // Checks both sides of each boundary.
  test.each([
    [100, 'High'],
    [70, 'High'],
    [69, 'Medium'],
    [40, 'Medium'],
    [39, 'Low'],
    [0, 'Low'],
  ])('a score of %i is %s', (score, level) => {
    expect(priorityLevel(score)).toBe(level);
  });
});

describe('due dates', () => {
  test('todayIso pads month and day with zeros', () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('daysUntil counts whole calendar days, negative when overdue', () => {
    expect(daysUntil('2026-12-10', NOW)).toBe(0);
    expect(daysUntil('2026-12-09', NOW)).toBe(-1);
    expect(daysUntil('2027-01-01', NOW)).toBe(22);
  });

  test('dueState labels open orders as overdue, today or upcoming', () => {
    expect(dueState(makeOrder({ dueDate: '2026-12-01' }), NOW)).toBe('overdue');
    expect(dueState(makeOrder({ dueDate: '2026-12-10' }), NOW)).toBe('today');
    expect(dueState(makeOrder({ dueDate: '2026-12-11' }), NOW)).toBe('upcoming');
  });

  test('dueState treats a Completed order as done, even when its date has passed', () => {
    expect(dueState(makeOrder({ status: 'Completed', dueDate: '2026-12-01' }), NOW)).toBe('done');
  });

  test('formatDate shows a short, readable date', () => {
    expect(formatDate('2026-12-18')).toBe('18 Dec 2026');
  });
});
