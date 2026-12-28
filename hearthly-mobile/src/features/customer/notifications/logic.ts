import { istDay } from '@/features/customer/regular/logic';
import type { AppNotification } from './types';

/** "Today" / "Earlier" by IST calendar day. */
export function groupByDay(items: AppNotification[], nowMs: number) {
  const today = istDay(nowMs);
  return {
    today: items.filter(n => istDay(Date.parse(n.created_at)) === today),
    earlier: items.filter(n => istDay(Date.parse(n.created_at)) !== today),
  };
}

export type Ago =
  | { key: 'now' }
  | { key: 'minAgo' | 'hrAgo'; count: number }
  | { key: 'date' };

/** Relative time for the last 24 hours, otherwise a date. */
export function ago(iso: string, nowMs: number): Ago {
  const mins = Math.floor((nowMs - Date.parse(iso)) / 60000);
  if (mins < 1) {
    return { key: 'now' };
  }
  if (mins < 60) {
    return { key: 'minAgo', count: mins };
  }
  if (mins < 24 * 60) {
    return { key: 'hrAgo', count: Math.floor(mins / 60) };
  }
  return { key: 'date' };
}

export const unreadCount = (items: AppNotification[]) =>
  items.filter(n => !n.read).length;

/** Optimistic read marks. */
export const markRead = (items: AppNotification[], id: string) =>
  items.map(n => (n.id === id ? { ...n, read: true } : n));
export const markAll = (items: AppNotification[]) =>
  items.map(n => ({ ...n, read: true }));
