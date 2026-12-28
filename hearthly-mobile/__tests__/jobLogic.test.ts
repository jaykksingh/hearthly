import {
  arrivalState,
  callOffView,
  checklistProgress,
  formatElapsed,
  initialsOf,
  isTrackable,
  routeProgress,
  stageTitleKey,
  whatsappUrl,
} from '../src/features/customer/job/logic';
import {
  canSubmitRating,
  needsProblem,
  pruneTags,
  ratingWordKey,
  tagsFor,
  toggleTag,
} from '../src/features/customer/job/rating';
import {
  isValidUpiId,
  payErrorKey,
  totalWithTip,
} from '../src/features/customer/pay/logic';

describe('job logic', () => {
  it('formats the running clock', () => {
    const start = '2026-11-12T04:34:00.000Z';
    const t = new Date(start).getTime();
    expect(formatElapsed(null, t)).toBe('00:00');
    expect(formatElapsed(start, t + 22 * 60000)).toBe('22:00');
    expect(formatElapsed(start, t + 65 * 60000 + 9000)).toBe('1:05:09');
    expect(formatElapsed(start, t - 5000)).toBe('00:00');
  });
  it('moves the worker along the route', () => {
    expect(routeProgress(12)).toBe(0);
    expect(routeProgress(6)).toBe(0.5);
    expect(routeProgress(0)).toBe(1);
    expect(routeProgress(30)).toBe(0);
  });
  it('builds initials and whatsapp links', () => {
    expect(initialsOf('Ramesh Kumar')).toBe('RK');
    expect(whatsappUrl('code 4827 & go')).toBe('whatsapp://send?text=code%204827%20%26%20go');
  });
  it('knows which statuses can be tracked', () => {
    expect(isTrackable('assigned')).toBe(true);
    expect(isTrackable('finding_worker')).toBe(false);
    expect(isTrackable('canceled')).toBe(false);
  });
  it('maps stages', () => {
    expect(stageTitleKey('awaiting_payment')).toBe('done');
    expect(arrivalState({ stage: 'on_the_way', eta: { minutes: 12, distance_km: 2, updated_at: '' } })).toBe('assigned');
    expect(arrivalState({ stage: 'on_the_way', eta: { minutes: 2, distance_km: 0.4, updated_at: '' } })).toBe('arriving');
    expect(arrivalState({ stage: 'arrived', eta: null })).toBe('arrived');
  });
  it('reads the call-off view', () => {
    expect(callOffView({ call_off: null, stage: 'on_the_way' })).toBe('none');
    expect(callOffView({ call_off: { state: 'searching' } as never, stage: 'on_the_way' })).toBe('searching');
    expect(callOffView({ call_off: { state: 'arranged' } as never, stage: 'on_the_way' })).toBe('arranged');
    expect(callOffView({ call_off: null, stage: 'skipped' })).toBe('skipped');
  });
  it('counts checklist progress', () => {
    expect(
      checklistProgress([
        { id: 'a', state: 'done' },
        { id: 'b', state: 'current' },
      ] as never),
    ).toEqual({ done: 1, total: 2 });
  });
});

describe('pay logic', () => {
  it('validates UPI IDs', () => {
    expect(isValidUpiId('ramesh@okhdfcbank')).toBe(true);
    expect(isValidUpiId(' a.b-c@ybl ')).toBe(true);
    expect(isValidUpiId('ramesh')).toBe(false);
    expect(isValidUpiId('@ybl')).toBe(false);
    expect(isValidUpiId('r@1')).toBe(false);
  });
  it('adds the tip', () => {
    expect(totalWithTip(83700, 5000)).toBe(88700);
  });
  it('maps payment errors', () => {
    expect(payErrorKey({ code: 'PAYMENT_FAILED' })).toBe('failed');
    expect(payErrorKey({ code: 'UPI_INVALID' })).toBe('upiInvalid');
    expect(payErrorKey(new Error('x'))).toBe('generic');
  });
});

describe('rating', () => {
  it('asks what went wrong for 1-2 stars', () => {
    expect(needsProblem(2)).toBe(true);
    expect(needsProblem(3)).toBe(false);
    expect(tagsFor(1)).toContain('late');
    expect(tagsFor(5)).toContain('on_time');
  });
  it('toggles and prunes tags', () => {
    expect(toggleTag([], 'polite')).toEqual(['polite']);
    expect(toggleTag(['polite'], 'polite')).toEqual([]);
    expect(pruneTags(['polite', 'late'], 2)).toEqual(['late']);
  });
  it('words and validity', () => {
    expect(ratingWordKey(4)).toBe('good');
    expect(canSubmitRating(0)).toBe(false);
    expect(canSubmitRating(5)).toBe(true);
  });
});

import {
  advanceJob,
  answerBill,
  callOffJob,
  arrangeSubstitute,
  newJob,
  simulatePay,
  tickEta,
  makeReceipt,
  BILL,
} from '../src/features/customer/job/data';

describe('demo job state', () => {
  const now = Date.parse('2026-11-12T05:00:00Z');
  it('walks the stages and blocks finishing with an unanswered bill', () => {
    let j = newJob('b', now);
    expect(tickEta(j, now).eta?.minutes).toBe(11);
    j = advanceJob(j, now).job;
    expect(j.stage).toBe('arrived');
    j = advanceJob(j, now).job;
    expect(j.stage).toBe('in_progress');
    expect(advanceJob(j, now).blocked).toBe('material_pending');
    j = answerBill(j, 'approve');
    j = advanceJob(j, now).job;
    expect(j.stage).toBe('awaiting_payment');
    expect(BILL.subtotal_paise).toBe(83700);
    expect(makeReceipt(5000, now).amount_paise).toBe(88700);
  });
  it('hands over to a substitute after a call-off', () => {
    let j = callOffJob(newJob('b', now), now);
    expect(j.call_off?.state).toBe('searching');
    j = arrangeSubstitute(j, now);
    expect(j.call_off?.substitute?.worker.name).toBe('Imran Sheikh');
    expect(advanceJob(j, now).job.worker.name).toBe('Imran Sheikh');
  });
  it('simulates payment failures', async () => {
    await expect(simulatePay({ type: 'upi_id', vpa: 'nope' }, 0)).rejects.toMatchObject({ code: 'UPI_INVALID' });
    await expect(simulatePay({ type: 'upi_id', vpa: 'fail@ybl' }, 0)).rejects.toMatchObject({ code: 'PAYMENT_FAILED' });
    await expect(simulatePay({ type: 'upi_app', app: 'gpay' }, 0)).resolves.toBeUndefined();
  });
});
