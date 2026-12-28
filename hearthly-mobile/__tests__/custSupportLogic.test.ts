import {
  addDays,
  buildCalendar,
  dayStatus,
  lastDayFor,
  leadingBlanks,
  monthGrid,
  monthLabel,
  monthSummary,
  pauseRange,
  shiftMonth,
  skippableDays,
  windowFor,
} from '../src/features/customer/regular/logic';
import {
  SKIPPED_DAYS,
  START_DATE,
  SUBSTITUTE_DAYS,
  TODAY,
} from '../src/features/customer/regular/data';
import {
  ago,
  groupByDay,
  markAll,
  markRead,
  unreadCount,
} from '../src/features/customer/notifications/logic';
import { NOTIFICATIONS, NOW_MS } from '../src/features/customer/notifications/data';
import {
  openTickets,
  searchFaqs,
  validateReport,
} from '../src/features/customer/support/logic';
import { FAQ_TOPICS, TICKETS } from '../src/features/customer/support/data';

const rules = { start: START_DATE, skips: SKIPPED_DAYS, substitutes: SUBSTITUTE_DAYS };
const oct = buildCalendar('2026-10', rules, TODAY);

describe('regular help calendar', () => {
  it('starts the grid on Thursday for October 2026 (Monday first)', () => {
    expect(leadingBlanks('2026-10-01')).toBe(3);
    const grid = monthGrid('2026-10', oct);
    expect(grid.slice(0, 3)).toEqual([null, null, null]);
    expect(grid[3]?.date).toBe('2026-10-01');
    expect(grid).toHaveLength(3 + 31);
  });
  it('marks present, substitute, skipped, today and upcoming days', () => {
    const by = Object.fromEntries(oct.map(d => [d.date, d]));
    expect(by['2026-10-10'].status).toBe('present');
    expect(by['2026-10-15'].status).toBe('substitute');
    expect(by['2026-10-23'].status).toBe('skipped');
    expect(by['2026-10-29'].is_today).toBe(true);
    expect(by['2026-10-30'].status).toBe('scheduled');
  });
  it('handles pauses, end date and days before the start', () => {
    const r = { ...rules, paused: { from: '2026-10-30', until: '2026-11-01' }, endsOn: '2026-11-05' };
    expect(dayStatus(r, '2026-10-31', TODAY)).toBe('paused');
    expect(dayStatus(r, '2026-11-02', TODAY)).toBe('scheduled');
    expect(dayStatus(r, '2026-11-06', TODAY)).toBe('none');
    expect(dayStatus(r, '2026-08-31', TODAY)).toBe('none');
    expect(
      dayStatus({ ...rules, paused: { from: '2026-10-30', until: null } }, '2026-12-01', TODAY),
    ).toBe('paused');
  });
  it('counts visits so far and prices them', () => {
    const s = monthSummary(oct, TODAY, 36000);
    // Oct 1..29 = 29 days minus the skipped 23rd.
    expect(s.visits).toBe(28);
    expect(s.amount_paise).toBe(28 * 36000);
  });
  it('shifts months across a year', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthLabel('2026-10', 'en')).toBe('October 2026');
  });
});

describe('regular help flows', () => {
  it('offers the next 14 days that are not already skipped', () => {
    const next = buildCalendar('2026-11', rules, TODAY);
    const days = skippableDays(TODAY, [...oct, ...next]);
    expect(days).toHaveLength(14);
    expect(days[0]).toBe('2026-10-30');
    const skipped = { ...rules, skips: [...SKIPPED_DAYS, '2026-10-30'] };
    const withSkip = skippableDays(TODAY, [
      ...buildCalendar('2026-10', skipped, TODAY),
      ...buildCalendar('2026-11', skipped, TODAY),
    ]);
    expect(withSkip).not.toContain('2026-10-30');
  });
  it('pauses from tomorrow for a fixed length or until resumed', () => {
    expect(pauseRange('d3', TODAY)).toEqual({ from: '2026-10-30', until: '2026-11-01' });
    expect(pauseRange('w1', TODAY).until).toBe('2026-11-05');
    expect(pauseRange('open', TODAY).until).toBeNull();
  });
  it('builds two-hour windows and last days', () => {
    expect(windowFor('08:00')).toEqual({ start: '08:00', end: '10:00' });
    expect(lastDayFor('in7', TODAY)).toBe(addDays(TODAY, 7));
  });
});

describe('notifications inbox', () => {
  it('groups by IST day and labels relative time', () => {
    const g = groupByDay(NOTIFICATIONS, NOW_MS);
    expect(g.today.map(n => n.id)).toEqual(['n1', 'n2', 'n3']);
    expect(g.earlier.map(n => n.id)).toEqual(['n4', 'n5']);
    expect(ago(NOTIFICATIONS[0].created_at, NOW_MS)).toEqual({ key: 'minAgo', count: 10 });
    expect(ago(NOTIFICATIONS[1].created_at, NOW_MS)).toEqual({ key: 'hrAgo', count: 1 });
    expect(ago(NOTIFICATIONS[3].created_at, NOW_MS)).toEqual({ key: 'date' });
    expect(ago(new Date(NOW_MS).toISOString(), NOW_MS)).toEqual({ key: 'now' });
  });
  it('marks one or all as read', () => {
    expect(unreadCount(NOTIFICATIONS)).toBe(3);
    expect(unreadCount(markRead(NOTIFICATIONS, 'n1'))).toBe(2);
    expect(unreadCount(markAll(NOTIFICATIONS))).toBe(0);
  });
});

describe('support', () => {
  it('searches questions and answers in the current language', () => {
    expect(searchFaqs(FAQ_TOPICS, 'refund', 'en').map(i => i.id)).toContain('payments-2');
    expect(searchFaqs(FAQ_TOPICS, 'रिफ़ंड', 'hi').length).toBeGreaterThan(0);
    expect(searchFaqs(FAQ_TOPICS, '   ', 'en')).toEqual([]);
    expect(searchFaqs(FAQ_TOPICS, 'zzzz', 'en')).toEqual([]);
  });
  it('validates the problem report', () => {
    expect(validateReport({ category: null, description: ' ' })).toEqual({
      category: true,
      description: true,
    });
    expect(validateReport({ category: 'damage', description: 'Cracked tile' })).toEqual({});
  });
  it('counts open tickets', () => {
    expect(openTickets(TICKETS)).toBe(1);
  });
});
