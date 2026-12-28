import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import '@/shared/i18n';
import HelpScreen from '../src/features/customer/support/HelpScreen';
import ReportProblemScreen from '../src/features/customer/support/ReportProblemScreen';
import TicketsScreen from '../src/features/customer/support/TicketsScreen';
import FaqTopicScreen from '../src/features/customer/support/FaqTopicScreen';
import NotificationsScreen from '../src/features/customer/notifications/NotificationsScreen';
import NotificationSettingsScreen from '../src/features/customer/notifications/NotificationSettingsScreen';
import RegularHelpScreen from '../src/features/customer/regular/RegularHelpScreen';
import RegularActionScreen from '../src/features/customer/regular/RegularActionScreen';
import MandateScreen from '../src/features/customer/regular/MandateScreen';
import { RegularHelpTab } from '../src/features/customer/regular/RegularHelpCards';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const nav = () =>
  ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    replace: jest.fn(),
    popTo: jest.fn(),
  } as any);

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
  mockNavigate.mockClear();
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
});
const byId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findByProps({ testID: id });
const press = async (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  ReactTestRenderer.act(async () => {
    byId(r, id).props.onPress();
  });
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as unknown) === 'Text')
    .map(n => n.children.join(''))
    .join(' | ');

describe('help and support', () => {
  it('shows contact tiles, topics and requests, and opens a topic', async () => {
    const r = await render(<HelpScreen />);
    expect(texts(r)).toContain('Booking and timing');
    expect(texts(r)).toContain('In an emergency call 112');
    await press(r, 'topic-payments');
    expect(mockNavigate).toHaveBeenCalledWith('FaqTopic', { topicId: 'payments' });
    await press(r, 'help-tickets');
    expect(mockNavigate).toHaveBeenCalledWith('Tickets');
  });
  it('searches the FAQs and shows an empty result', async () => {
    const r = await render(<HelpScreen />);
    await ReactTestRenderer.act(async () => {
      byId(r, 'help-search').props.onChangeText('refund');
    });
    expect(texts(r)).toContain('When will I get my refund?');
    await ReactTestRenderer.act(async () => {
      byId(r, 'help-search').props.onChangeText('qqqq');
    });
    expect(texts(r)).toContain('No answers for "qqqq"');
  });
  it('renders a topic and the ticket list', async () => {
    const n = nav();
    const t = await render(
      <FaqTopicScreen navigation={n} route={{ params: { topicId: 'safety' } } as any} />,
    );
    expect(texts(t)).toContain('Are workers verified?');
    const l = await render(<TicketsScreen navigation={n} route={{} as any} />);
    expect(texts(l)).toContain('HT-1041');
    await press(l, 'ticket-tk-1041');
    expect(n.navigate).toHaveBeenCalledWith('TicketDetail', { id: 'tk-1041' });
  });
});

describe('report a problem', () => {
  it('asks for a description, then confirms', async () => {
    const n = nav();
    const r = await render(
      <ReportProblemScreen navigation={n} route={{ params: { bookingId: 'b1' } } as any} />,
    );
    expect(texts(r)).toContain('Electrician · Ramesh Kumar');
    await press(r, 'report-send');
    expect(texts(r)).toContain('Tell us what happened.');
    expect(byId(r, 'report-send')).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      byId(r, 'report-description').props.onChangeText('Switch sparks');
    });
    await press(r, 'report-res-refund');
    await press(r, 'report-add-photo');
    await press(r, 'report-send');
    expect(texts(r)).toContain('We got your report');
    await press(r, 'report-view-tickets');
    expect(n.replace).toHaveBeenCalledWith('Tickets');
  });
});

describe('notifications', () => {
  it('shows unread items, opens a deep link and marks all read', async () => {
    const n = nav();
    const r = await render(<NotificationsScreen navigation={n} route={{} as any} />);
    expect(texts(r)).toContain('Ramesh Kumar is coming');
    expect(texts(r)).toContain('10 min ago');
    expect(r.root.findAllByProps({ testID: 'unread-n1' }).length).toBeGreaterThan(0);
    await press(r, 'notification-n1');
    expect(n.navigate).toHaveBeenCalledWith('BookingDetail', { id: 'bk-sample-1' });
    expect(r.root.findAllByProps({ testID: 'unread-n1' }).length).toBe(0);
    await press(r, 'notification-n2');
    expect(n.navigate).toHaveBeenCalledWith('RegularHelp', { id: 'reg-1' });
    await press(r, 'mark-all-read');
    expect(r.root.findAllByProps({ testID: 'unread-n3' }).length).toBe(0);
  });
  it('explains before asking for permission and toggles topics', async () => {
    const r = await render(
      <NotificationSettingsScreen navigation={nav()} route={{} as any} />,
    );
    expect(r.root.findAllByProps({ testID: 'perm-off' }).length).toBeGreaterThan(0);
    await press(r, 'turn-on');
    expect(texts(r)).toContain('Stay in the loop');
    await press(r, 'explain-allow');
    expect(r.root.findAllByProps({ testID: 'perm-on' }).length).toBeGreaterThan(0);
  });
});

describe('regular help', () => {
  it('shows the schedule, today, the calendar and the month total', async () => {
    const n = nav();
    const r = await render(
      <RegularHelpScreen navigation={n} route={{ params: { id: 'reg-1' } } as any} />,
    );
    const s = texts(r);
    expect(s).toContain('Sunita · Cook');
    expect(s).toContain('Rekha Devi is coming instead');
    expect(s).toContain('October 2026');
    expect(s).toContain('₹10,080');
    await press(r, 'month-next');
    expect(texts(r)).toContain('November 2026');
    await press(r, 'action-skip');
    expect(n.navigate).toHaveBeenCalledWith('RegularAction', { id: 'reg-1', kind: 'skip' });
    await press(r, 'action-mandate');
    expect(n.navigate).toHaveBeenCalledWith('Mandate', { id: 'reg-1' });
  });
  it('lists regular help in the bookings tab', async () => {
    const r = await render(<RegularHelpTab />);
    await press(r, 'regular-reg-1');
    expect(mockNavigate).toHaveBeenCalledWith('RegularHelp', { id: 'reg-1' });
  });
  it('skips a day and returns with a notice', async () => {
    const n = nav();
    const r = await render(
      <RegularActionScreen navigation={n} route={{ params: { id: 'reg-1', kind: 'skip' } } as any} />,
    );
    expect(byId(r, 'action-submit').props.disabled).toBe(true);
    await press(r, 'skip-2026-10-30');
    await press(r, 'action-submit');
    expect(n.popTo).toHaveBeenCalledWith('RegularHelp', {
      id: 'reg-1',
      notice: expect.stringContaining('Skipped'),
    });
  });
  it.each(['pause', 'time', 'worker', 'end'] as const)('renders the %s flow', async kind => {
    const r = await render(
      <RegularActionScreen navigation={nav()} route={{ params: { id: 'reg-1', kind } } as any} />,
    );
    expect(byId(r, 'action-submit')).toBeTruthy();
  });
  it('ends the service after a confirmation', async () => {
    const n = nav();
    const r = await render(
      <RegularActionScreen navigation={n} route={{ params: { id: 'reg-1', kind: 'end' } } as any} />,
    );
    await press(r, 'action-submit');
    expect(texts(r)).toContain("End Sunita's service?");
  });
  it('pauses and resumes the AutoPay mandate', async () => {
    const r = await render(
      <MandateScreen navigation={nav()} route={{ params: { id: 'reg-1' } } as any} />,
    );
    expect(texts(r)).toContain('₹12,000');
    await press(r, 'mandate-pause');
    expect(texts(r)).toContain('AutoPay paused.');
    await press(r, 'mandate-resume');
    expect(texts(r)).toContain('AutoPay is on again.');
  });
});
