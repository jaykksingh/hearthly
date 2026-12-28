import {
  formatDate,
  formatTime,
  localizeProper,
  type Lang,
} from '@/shared/format';
import type { JobLocation } from '../types';

const IST_MS = 330 * 60 * 1000;
const istDay = (ms: number) => Math.floor((ms + IST_MS) / 86400000);

/** 0 = today, 1 = tomorrow (IST), negative = past. */
export function istDayDiff(iso: string, nowMs: number): number {
  return istDay(Date.parse(iso)) - istDay(nowMs);
}

/** "Today, 4:30 PM" / "आज, शाम 4:30"; other days use the date. */
export function formatSlotStart(
  iso: string,
  nowMs: number,
  lang: Lang,
  words: { today: string; tomorrow: string },
): string {
  const diff = istDayDiff(iso, nowMs);
  const time = formatTime(iso, lang);
  if (diff === 0) {
    return `${words.today}, ${time}`;
  }
  if (diff === 1) {
    return `${words.tomorrow}, ${time}`;
  }
  return `${formatDate(iso, lang)}, ${time}`;
}

/** "Gaur City 2, Tower 7, Greater Noida West" without empty parts. */
export function locationText(l: JobLocation, lang: Lang = 'en'): string {
  return localizeProper(
    [l.society_name, l.tower, l.area].filter(Boolean).join(', '),
    lang,
  );
}
