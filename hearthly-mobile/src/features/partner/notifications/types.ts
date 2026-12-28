import type { Text2 } from '@/types';

// Shapes for the notifications inbox (PAR-SUP-03).
export type NotificationKind =
  | 'new_job'
  | 'payout'
  | 'verification'
  | 'skill_test'
  | 'demand';

export type NotificationLink =
  | { type: 'home' }
  | { type: 'offer'; id: string }
  | { type: 'job'; id: string }
  | { type: 'payouts' }
  | { type: 'profile' }
  | { type: 'training' }
  | { type: 'availability' };

export type PartnerNotification = {
  id: string;
  kind: NotificationKind;
  title: Text2;
  body: Text2;
  at: string;
  read: boolean;
  link: NotificationLink;
};

export type NotificationsView = {
  items: PartnerNotification[];
};
