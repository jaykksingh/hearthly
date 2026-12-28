// All dates and times are shown in IST (UTC+05:30), computed by hand so the
// result does not depend on the device time zone or on Intl support.
export type Lang = 'en' | 'hi';

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_HI = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTHS_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

function toIst(input: Date | string | number) {
  const d = new Date(input);
  const t = new Date(d.getTime() + IST_OFFSET_MS);
  return {
    weekday: t.getUTCDay(),
    day: t.getUTCDate(),
    month: t.getUTCMonth(),
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
  };
}

/** "Mon, Nov 2" / "शनि, 31 अक्टूबर". */
export function formatDate(
  input: Date | string | number,
  lang: Lang = 'en',
): string {
  const p = toIst(input);
  if (lang === 'hi') {
    return `${DAYS_HI[p.weekday]}, ${p.day} ${MONTHS_HI[p.month]}`;
  }
  return `${DAYS_EN[p.weekday]}, ${MONTHS_EN[p.month]} ${p.day}`;
}

/** "7:00 AM" / "सुबह 7:00". */
export function formatTime(
  input: Date | string | number,
  lang: Lang = 'en',
): string {
  const { hour, minute } = toIst(input);
  const mm = String(minute).padStart(2, '0');
  if (lang === 'hi') {
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    let period = 'रात';
    if (hour >= 4 && hour < 12) {
      period = 'सुबह';
    } else if (hour >= 12 && hour < 16) {
      period = 'दोपहर';
    } else if (hour >= 16 && hour < 20) {
      period = 'शाम';
    }
    return `${period} ${h12}:${mm}`;
  }
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** "m:ss" countdown, tabular figures are applied by the caller. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
