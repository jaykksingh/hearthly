import React from 'react';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { formatDate } from '@/shared/format/datetime';
import { colors } from '@/shared/theme';
import { dayNumber } from './logic';

const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEK_HI = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

/** Weekday label, 0 = Sunday. */
export const weekdayShort = (d: number, lang: 'en' | 'hi') =>
  (lang === 'hi' ? WEEK_HI : WEEK_EN)[d];

/** Small caps day heading: the date, or "Today, Thu" for today. */
export function DayHeading({ at, now }: { at: string; now: number }) {
  const { t } = useTranslation();
  const { lang } = useLang();
  const isToday = dayNumber(Date.parse(at)) === dayNumber(now);
  const day = weekdayShort(
    new Date(Date.parse(at) + 330 * 60000).getUTCDay(),
    lang,
  );
  return (
    <AppText variant="eyebrow" color={colors.textMuted}>
      {isToday ? t('partnerEarn.payouts.today', { day }) : formatDate(at, lang)}
    </AppText>
  );
}
