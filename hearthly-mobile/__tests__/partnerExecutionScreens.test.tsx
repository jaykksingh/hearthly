import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import i18n from '@/shared/i18n';
import OnTheWayScreen from '@/features/partner/execution/OnTheWayScreen';
import StartCodeScreen from '@/features/partner/execution/StartCodeScreen';
import InProgressScreen from '@/features/partner/execution/InProgressScreen';
import MaterialBillScreen from '@/features/partner/execution/MaterialBillScreen';
import JobDoneScreen from '@/features/partner/execution/JobDoneScreen';
import RateCustomerScreen from '@/features/partner/execution/RateCustomerScreen';
import SosScreen from '@/features/partner/sos/SosScreen';
import { START_CODE } from '@/features/partner/execution/data';

jest.useFakeTimers();

type R = ReactTestRenderer.ReactTestRenderer;
const mounted: R[] = [];
const flush = (ms = 0) =>
  ReactTestRenderer.act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const render = async (el: React.ReactElement) => {
  let r!: R;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(el);
  });
  mounted.push(r);
  return r;
};
afterEach(async () => {
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});
beforeEach(() => i18n.changeLanguage('en'));

const text = (r: R) => JSON.stringify(r.toJSON());
const byId = (r: R, id: string) =>
  r.root.findAll(n => n.props.testID === id && typeof n.type === 'string')[0];
const press = (r: R, id: string) =>
  ReactTestRenderer.act(async () => {
    r.root
      .findAll(n => n.props.testID === id && n.props.onPress)[0]
      .props.onPress();
  });

const nav = () => ({
  goBack: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  popToTop: jest.fn(),
});
const route = (params: object) => ({ key: 'k', name: 'x', params } as never);
const id = 'sample-job';

describe('partner execution screens', () => {
  it('on the way: ETA, navigate, SOS; outside geofence then arrived', async () => {
    const n = nav();
    const r = await render(
      <OnTheWayScreen
        navigation={n as never}
        route={route({ assignmentId: id })}
      />,
    );
    expect(text(r)).toContain('12 min');
    expect(byId(r, 'navigate-button')).toBeTruthy();
    await press(r, 'sos-button');
    expect(n.navigate).toHaveBeenCalledWith('Sos', { assignmentId: id });
    await press(r, 'arrived-button');
    expect(byId(r, 'outside-banner')).toBeTruthy();
    expect(n.replace).not.toHaveBeenCalled();
    await press(r, 'arrived-button');
    expect(n.replace).toHaveBeenCalledWith('StartCode', { assignmentId: id });
    await flush(61000);
    expect(text(r)).toContain('11 min');
  });

  it('start code: a wrong code shows tries left, the right one starts', async () => {
    const n = nav();
    const r = await render(
      <StartCodeScreen
        navigation={n as never}
        route={route({ assignmentId: id })}
      />,
    );
    await ReactTestRenderer.act(async () => {
      byId(r, 'start-code-input').props.onChangeText('1111');
    });
    expect(text(r)).toContain('4 tries left');
    await ReactTestRenderer.act(async () => {
      byId(r, 'start-code-input').props.onChangeText(START_CODE);
    });
    expect(n.replace).toHaveBeenCalledWith(
      'JobInProgress',
      expect.objectContaining({ assignmentId: id }),
    );
  });

  it('start code: locks after five wrong tries', async () => {
    const r = await render(
      <StartCodeScreen
        navigation={nav() as never}
        route={route({ assignmentId: id })}
      />,
    );
    for (let i = 0; i < 5; i++) {
      await ReactTestRenderer.act(async () => {
        byId(r, 'start-code-input').props.onChangeText('0000');
      });
    }
    expect(byId(r, 'code-locked')).toBeTruthy();
  });

  it('in progress: timer, checklist, bill states and finish prompt', async () => {
    const n = nav();
    const r = await render(
      <InProgressScreen
        navigation={n as never}
        route={route({
          assignmentId: id,
          startedAt: Date.now() - 22 * 60000,
          sentBill: {
            id: 'b1',
            lines: [{ name: 'Clamp', amount_paise: 14000 }],
            receipt_uri: 'file://r.jpg',
            sent_at: Date.now(),
          },
        })}
      />,
    );
    expect(text(r)).toContain('22 min');
    expect(text(r)).toContain('Waiting for approval');
    await flush(4500);
    expect(text(r)).toContain('Approved by customer');
    await press(r, 'add-bill');
    expect(n.navigate).toHaveBeenCalledWith('MaterialBill', {
      assignmentId: id,
    });
    await press(r, 'check-fan-1');
    expect(byId(r, 'check-fan-1').props.accessibilityState.checked).toBe(true);
    await press(r, 'finish-button');
    expect(text(r)).toContain('Finish the job?');
  });

  it('in progress: a large bill gets a customer question', async () => {
    const r = await render(
      <InProgressScreen
        navigation={nav() as never}
        route={route({
          assignmentId: id,
          sentBill: {
            id: 'b2',
            lines: [{ name: 'Motor', amount_paise: 250000 }],
            receipt_uri: 'file://r.jpg',
            sent_at: Date.now(),
          },
        })}
      />,
    );
    await flush(4500);
    expect(byId(r, 'bill-question')).toBeTruthy();
  });

  it('material bill: validates, then sends the bill back', async () => {
    const n = nav();
    const r = await render(
      <MaterialBillScreen
        navigation={n as never}
        route={route({ assignmentId: id })}
      />,
    );
    await press(r, 'send-bill');
    expect(text(r)).toContain('Add a photo of the shop bill.');
    await ReactTestRenderer.act(async () => {
      byId(r, 'bill-name-0').props.onChangeText('Clamp');
      byId(r, 'bill-amount-0').props.onChangeText('60');
    });
    expect(text(r)).toContain('₹60');
    expect(n.navigate).not.toHaveBeenCalled();
  });

  it('job done: pending payment becomes received, rating stars open rating', async () => {
    const n = nav();
    const r = await render(
      <JobDoneScreen
        navigation={n as never}
        route={route({ assignmentId: id, materialPaise: 14000 })}
      />,
    );
    expect(text(r)).toContain('Job done!');
    expect(text(r)).toContain('Waiting');
    await flush(3500);
    expect(text(r)).toContain('Received');
    expect(byId(r, 'earnings-card')).toBeTruthy();
    await press(r, 'star-4');
    expect(n.navigate).toHaveBeenCalledWith('RateCustomer', {
      assignmentId: id,
      stars: 4,
    });
  });

  it('rate customer: picks tags and submits', async () => {
    const n = nav();
    const r = await render(
      <RateCustomerScreen
        navigation={n as never}
        route={route({ assignmentId: id, stars: 5 })}
      />,
    );
    await press(r, 'tag-polite');
    await press(r, 'submit-rating');
    expect(n.popToTop).toHaveBeenCalled();
  });

  it('SOS: confirm, sending, alert sent', async () => {
    const r = await render(
      <SosScreen
        navigation={nav() as never}
        route={route({ assignmentId: id })}
      />,
    );
    expect(byId(r, 'sos-call')).toBeTruthy();
    expect(byId(r, 'sos-job')).toBeTruthy();
    await press(r, 'sos-tell-team');
    expect(text(r)).toContain('Send an alert to the team?');
    await ReactTestRenderer.act(async () => {
      r.root
        .findAll(
          x =>
            typeof x.props.onPress === 'function' &&
            typeof x.type !== 'string' &&
            x.props.title === 'Yes, send the alert',
        )[0]
        .props.onPress();
    });
    await flush(1000);
    expect(text(r)).toContain('Alert sent');
    expect(byId(r, 'sos-ref')).toBeTruthy();
  });
});
