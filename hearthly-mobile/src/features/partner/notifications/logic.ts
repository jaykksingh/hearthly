import type { NotificationLink, PartnerNotification } from './types';
import { dayNumber } from '../earnings/logic';

export const unreadCount = (items: PartnerNotification[]): number =>
  items.filter(n => !n.read).length;

export type WhenLabel =
  | { kind: 'now' }
  | { kind: 'time'; at: string }
  | { kind: 'yesterday' }
  | { kind: 'day'; at: string };

/** Inbox timestamp: now (under 10 min), clock time today, yesterday, then the date. */
export function whenLabel(at: string, now: number): WhenLabel {
  const ms = Date.parse(at);
  if (now - ms < 10 * 60000 && now >= ms) {
    return { kind: 'now' };
  }
  const diff = dayNumber(now) - dayNumber(ms);
  if (diff <= 0) {
    return { kind: 'time', at };
  }
  return diff === 1 ? { kind: 'yesterday' } : { kind: 'day', at };
}

export type Destination =
  | { route: 'Tabs'; params: { screen: 'Home' | 'Profile' } }
  | { route: 'Offer'; params: { offerId: string } }
  | { route: 'JobDetail'; params: { assignmentId: string } }
  | { route: 'Payouts' | 'Training' | 'Availability'; params: undefined };

/** Where a tapped notification goes (deep link). */
export function destinationFor(link: NotificationLink): Destination {
  switch (link.type) {
    case 'offer':
      return { route: 'Offer', params: { offerId: link.id } };
    case 'job':
      return { route: 'JobDetail', params: { assignmentId: link.id } };
    case 'payouts':
      return { route: 'Payouts', params: undefined };
    case 'training':
      return { route: 'Training', params: undefined };
    case 'availability':
      return { route: 'Availability', params: undefined };
    case 'profile':
      return { route: 'Tabs', params: { screen: 'Profile' } };
    default:
      return { route: 'Tabs', params: { screen: 'Home' } };
  }
}

export const markRead = (
  items: PartnerNotification[],
  id?: string,
): PartnerNotification[] =>
  items.map(n => (id === undefined || n.id === id ? { ...n, read: true } : n));
