// Notification types. Also the proposal for the API phase (see PR body).
import type { Text2 } from '@/types';

export type NotificationKind =
  | 'booking'
  | 'regular_help'
  | 'bill'
  | 'payment'
  | 'offer';

export type NotificationLink =
  | { type: 'booking'; id: string }
  | { type: 'regular_help'; id: string }
  | { type: 'packs' };

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: Text2;
  body: Text2;
  created_at: string;
  read: boolean;
  deep_link: NotificationLink | null;
};

export type NotificationPrefs = {
  booking_updates: boolean;
  regular_help: boolean;
  payments: boolean;
  offers: boolean;
};
