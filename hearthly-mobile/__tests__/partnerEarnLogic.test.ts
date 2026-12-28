import {
  groupByDay,
  groupPayoutsByDay,
  linesInRange,
  payoutTone,
  totalsFor,
  weekBars,
  weekSent,
} from '../src/features/partner/earnings/logic';
import {
  DEMO_NOW,
  earnings,
  payouts,
} from '../src/features/partner/earnings/data';
import { barPercent, showAverage } from '../src/features/partner/ratings/logic';
import { fewRatings, ratings } from '../src/features/partner/ratings/data';
import {
  destinationFor,
  markRead,
  unreadCount,
  whenLabel,
} from '../src/features/partner/notifications/logic';
import { notifications } from '../src/features/partner/notifications/data';
import {
  nextVideo,
  scheduleGrid,
  testPhase,
  tierState,
  videoProgress,
} from '../src/features/partner/growth/logic';
import { regularClients, training } from '../src/features/partner/growth/data';

describe('earnings totals and grouping (PAR-ERN-01/03)', () => {
  it('today is Rs 1,198 over 3 jobs and excludes material refund', () => {
    const t = totalsFor(earnings.lines, 'today', DEMO_NOW);
    expect(t.earnings_paise).toBe(119800);
    expect(t.jobs).toBe(3);
    expect(t.material_paise).toBe(14000);
  });
  it('last 7 days is Rs 6,958 and has a day off', () => {
    expect(totalsFor(earnings.lines, 'week', DEMO_NOW).earnings_paise).toBe(
      695800,
    );
    const bars = weekBars(earnings.lines, DEMO_NOW);
    expect(bars).toHaveLength(7);
    expect(bars[6].isToday).toBe(true);
    expect(bars.filter(b => b.total_paise === 0)).toHaveLength(1);
    expect(bars.reduce((s, b) => s + b.total_paise, 0)).toBe(695800);
  });
  it('month covers 1 to 12 Nov only', () => {
    const month = linesInRange(earnings.lines, 'month', DEMO_NOW);
    expect(
      month.every(l => Date.parse(l.at) >= Date.parse('2026-10-31T18:30:00Z')),
    ).toBe(true);
    expect(totalsFor(earnings.lines, 'month', DEMO_NOW).jobs).toBe(
      month.length,
    );
  });
  it('groups lines by day, newest first', () => {
    const g = groupByDay(earnings.lines.slice(0, 6));
    expect(g[0].lines[0].id).toBe('ln-today-3');
    expect(g.map(x => x.day)).toEqual(
      [...g.map(x => x.day)].sort((a, b) => b - a),
    );
  });
  it('handles no jobs', () => {
    expect(totalsFor([], 'today', DEMO_NOW)).toEqual({
      earnings_paise: 0,
      jobs: 0,
      material_paise: 0,
    });
  });
});

describe('payout statuses (PAR-ERN-02)', () => {
  it('sums sent payouts of the week and keeps failed ones out', () => {
    expect(weekSent(payouts.items, DEMO_NOW)).toEqual({
      paise: 345000,
      count: 4,
    });
    expect(
      groupPayoutsByDay(payouts.items)
        .flatMap(g => g.items)
        .some(p => p.status === 'failed'),
    ).toBe(false);
  });
  it('maps status to tone', () => {
    expect(payoutTone('sent')).toBe('success');
    expect(payoutTone('failed')).toBe('danger');
    expect(payoutTone('pending')).toBe('warning');
  });
});

describe('ratings (PAR-SUP-01)', () => {
  it('shows the average only from 5 ratings', () => {
    expect(showAverage(ratings)).toBe(true);
    expect(showAverage(fewRatings)).toBe(false);
  });
  it('computes bar widths', () => {
    expect(barPercent(256, ratings.distribution)).toBe(82);
    expect(barPercent(0, [0, 0, 0, 0, 0])).toBe(0);
  });
});

describe('notifications (PAR-SUP-03)', () => {
  it('counts and clears unread', () => {
    expect(unreadCount(notifications)).toBe(3);
    expect(unreadCount(markRead(notifications, 'nt-1'))).toBe(2);
    expect(unreadCount(markRead(notifications))).toBe(0);
  });
  it('labels times', () => {
    expect(whenLabel(notifications[0].at, DEMO_NOW).kind).toBe('now');
    expect(whenLabel(notifications[1].at, DEMO_NOW).kind).toBe('time');
    expect(whenLabel(notifications[2].at, DEMO_NOW).kind).toBe('yesterday');
    expect(whenLabel(notifications[4].at, DEMO_NOW).kind).toBe('day');
  });
  it('resolves deep links', () => {
    expect(destinationFor({ type: 'payouts' }).route).toBe('Payouts');
    expect(destinationFor({ type: 'offer', id: 'o1' })).toEqual({
      route: 'Offer',
      params: { offerId: 'o1' },
    });
    expect(destinationFor({ type: 'home' })).toEqual({
      route: 'Tabs',
      params: { screen: 'Home' },
    });
  });
});

describe('growth (PAR-GRO)', () => {
  it('tracks video progress', () => {
    expect(videoProgress(training.videos)).toEqual({
      done: 2,
      total: 3,
      pct: 67,
    });
    expect(nextVideo(training.videos)?.id).toBe('tv-3');
  });
  it('stays Helper until the test is passed', () => {
    expect(tierState(training)).toEqual({ tier: 'helper', dayRatePaise: null });
    const passed = {
      ...training,
      day_rate_paise: 90000,
      skill_test: { ...training.skill_test, status: 'passed' as const },
    };
    expect(tierState(passed)).toEqual({ tier: 'trade', dayRatePaise: 90000 });
  });
  it('knows the test phase', () => {
    expect(testPhase(training.skill_test)).toBe('book');
    expect(
      testPhase({
        ...training.skill_test,
        booked_slot_id: 'slot-1',
        status: 'booked',
      }),
    ).toBe('booked');
  });
  it('builds the weekly grid', () => {
    const g = scheduleGrid(regularClients.clients);
    expect(g[0].cells.every(c => c?.id === 'rc-1')).toBe(true);
    expect(g[1].cells.filter(c => c === null)).toHaveLength(2);
  });
});
