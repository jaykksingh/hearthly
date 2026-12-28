import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import '@/shared/i18n';
import TrackScreen from '../src/features/customer/job/TrackScreen';
import SubstituteScreen from '../src/features/customer/job/SubstituteScreen';
import RateScreen from '../src/features/customer/job/RateScreen';
import PayScreen from '../src/features/customer/pay/PayScreen';
import PaySuccessScreen from '../src/features/customer/pay/PaySuccessScreen';

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
const render = async (el: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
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
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');
const nav = () =>
  ({
    navigate: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
    canGoBack: () => true,
  } as never);
const route = (id: string, extra: object = {}) => ({ params: { id, ...extra } } as never);
const press = async (r: ReactTestRenderer.ReactTestRenderer, id: string) => {
  await ReactTestRenderer.act(async () => {
    r.root.findAll(n => n.props.testID === id && n.props.onPress)[0].props.onPress();
  });
};

describe('customer job screens', () => {
  it('shows the worker on the way with ETA and gate code', async () => {
    const r = await render(<TrackScreen navigation={nav()} route={route('bk-1')} />);
    const s = texts(r);
    expect(s).toContain('Ramesh Kumar');
    expect(s).toContain('12 min');
    expect(r.root.findAll(n => n.props.testID === 'map-placeholder').length).toBeGreaterThan(0);
    expect(r.root.findAll(n => n.props.testID === 'gate-pass').length).toBeGreaterThan(0);
  });

  it('walks the demo control to in progress and asks for the material bill', async () => {
    const r = await render(<TrackScreen navigation={nav()} route={route('bk-1')} />);
    await press(r, 'dev-advance');
    expect(texts(r)).toContain('has arrived');
    await press(r, 'dev-advance');
    const s = texts(r);
    expect(s).toContain('Job in progress');
    expect(s).toContain('Material bill waiting for you');
    expect(s).toContain('₹140');
    expect(r.root.findAll(n => n.props.testID === 'bill-approve').length).toBeGreaterThan(0);
    await press(r, 'bill-approve');
    expect(texts(r)).toContain('Material bill approved');
    await press(r, 'dev-advance');
  });

  it('shows the call-off banner in tracking', async () => {
    const r = await render(<TrackScreen navigation={nav()} route={route('bk-1')} />);
    await press(r, 'dev-calloff');
    expect(texts(r)).toContain('We are finding a substitute');
  });

  it('shows the substitute screen in its states', async () => {
    const searching = await render(<SubstituteScreen navigation={nav()} route={route('bk-1', { state: 'searching' })} />);
    expect(texts(searching)).toContain('Ramesh cannot come today');
    expect(texts(searching)).toContain('Still searching');
    const arranged = await render(<SubstituteScreen navigation={nav()} route={route('bk-1', { state: 'arranged' })} />);
    expect(texts(arranged)).toContain('Imran Sheikh');
    expect(texts(arranged)).toContain('Substitute guarantee applied');
    await press(arranged, 'skip-today');
    const none = await render(<SubstituteScreen navigation={nav()} route={route('bk-1')} />);
    expect(texts(none)).toContain('Nothing changed');
  });

  it('shows the bill, tip total and the UPI app chooser, then pays', async () => {
    const n = nav();
    const r = await render(<PayScreen navigation={n} route={route('bk-1')} />);
    expect(texts(r)).toContain('₹837');
    await press(r, 'tip-5000');
    expect(texts(r)).toContain('₹887');
    await press(r, 'pay-any-upi');
    expect(r.root.findAll(x => x.props.testID === 'upi-app-phonepe').length).toBeGreaterThan(0);
    jest.useFakeTimers();
    await ReactTestRenderer.act(async () => {
      r.root.findAll(x => x.props.testID === 'upi-app-phonepe')[0].props.onPress();
      jest.advanceTimersByTime(1000);
    });
    jest.useRealTimers();
    expect((n as unknown as { replace: jest.Mock }).replace).toHaveBeenCalledWith('JobPaySuccess', { id: 'bk-1', tip_paise: 5000 });
  });

  it('shows the receipt and the rating screen', async () => {
    const ok = await render(<PaySuccessScreen navigation={nav()} route={route('bk-1', { tip_paise: 5000 })} />);
    expect(texts(ok)).toContain('Payment successful');
    expect(texts(ok)).toContain('₹887 paid');
    const rate = await render(<RateScreen navigation={nav()} route={route('bk-1')} />);
    expect(texts(rate)).toContain('How was Ramesh?');
    await press(rate, 'star-2');
    expect(texts(rate)).toContain('What went wrong?');
    await press(rate, 'star-5');
    expect(texts(rate)).toContain('What went well?');
  });
});
