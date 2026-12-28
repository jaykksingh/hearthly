import { formatDate, formatTime, type Lang } from '@/shared/format';

/** "Sat, Nov 14 · 10:00 AM" in IST. */
export const formatSlot = (iso: string, lang: Lang) =>
  `${formatDate(iso, lang)} · ${formatTime(iso, lang)}`;

/** A YYYY-MM-DD IST date as "Sat, Nov 14". */
export const formatDay = (date: string, lang: Lang) =>
  formatDate(`${date}T12:00:00+05:30`, lang);
