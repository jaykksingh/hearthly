import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Banner,
  Card,
  PrimaryButton,
  Screen,
  SegmentedControl,
  StatusPill,
  Stepper,
  StickyFooter,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { useLang } from '@/shared/hooks/useLang';
import { formatPaise } from '@/shared/format';
import { colors, radius } from '@/shared/theme';
import type { CustomerNav } from '@/navigation/types';
import type { Address, Category, Service } from '@/types';
import DescribeSheet from './DescribeSheet';
import { ServiceInfo } from './ServiceRows';
import { quoteFor } from '../booking/pricing';
import { byTimeDraft, fixedDraft } from '../booking/logic';
import {
  buildByTimeQuote,
  buildFixedQuote,
  footerState,
  itemCount,
  type FooterState,
  type Qtys,
} from './logic';

type Seg = 'fixed' | 'by_time' | 'quote';

/** C07: a category's rate card; Continue starts the booking (M4). */
export default function RateCard({
  category,
  header,
  banner,
  address,
}: {
  category: Category;
  /** The address chosen on Home; carried on to the booking. */
  address?: Address;
  header: React.ReactNode;
  banner?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const nav = useNavigation<CustomerNav>();
  const segs = (['fixed', 'by_time', 'quote'] as const).filter(s =>
    category.booking_modes.includes(s),
  );
  const [seg, setSeg] = useState<Seg>(segs[0] ?? 'fixed');
  const [qtys, setQtys] = useState<Qtys>({});
  const [timeId, setTimeId] = useState<string | null>(null);
  const [hours, setHours] = useState<number | null>(null);
  const [describe, setDescribe] = useState(false);
  const [noted, setNoted] = useState(false);

  const services = category.services ?? [];
  const fixed = services.filter(s => s.mode === 'fixed' && s.price);
  const byTime = services.filter(s => s.mode === 'by_time' && s.price);
  const timeSvc = byTime.find(s => s.id === timeId) ?? byTime[0];
  const hrs = hours ?? timeSvc?.min_qty ?? 1;

  const request = useMemo(() => {
    if (seg === 'fixed') {
      return buildFixedQuote(category.slug, qtys);
    }
    if (seg === 'by_time') {
      return buildByTimeQuote(category.slug, timeSvc, hrs);
    }
    return null;
  }, [seg, category.slug, qtys, timeSvc, hrs]);
  const quote = request ? quoteFor(request) : null;

  const count = seg === 'fixed' ? itemCount(qtys) : request ? hrs : 0;
  const footer = footerState({ count, loading: false, error: false, quote });

  // The picks travel to the next screen in route params (no context).
  const onContinue = () => {
    const draft =
      seg === 'by_time' && timeSvc
        ? byTimeDraft(category, timeSvc, hrs)
        : fixedDraft(category, qtys);
    nav.navigate('JobSummary', { draft, address });
  };

  return (
    <Screen
      scroll
      header={header}
      gap={14}
      footer={
        seg === 'quote' ? undefined : (
          <Footer
            state={footer}
            countLabel={
              seg === 'by_time'
                ? t('catalog.footer.hours', { count })
                : t('catalog.footer.selected', { count })
            }
            online={!demoFlags.offline}
            onContinue={onContinue}
          />
        )
      }
    >
      {banner}
      {segs.length > 1 ? (
        <SegmentedControl<Seg>
          value={seg}
          onChange={setSeg}
          options={segs.map(v => ({ value: v, label: t(`catalog.seg.${v}`) }))}
        />
      ) : null}

      {seg === 'fixed' ? (
        <>
          <AppText variant="caption" color={colors.textMuted}>
            {t('catalog.fixedHint')}
          </AppText>
          {fixed.length === 0 ? (
            <AppText variant="body" color={colors.textMuted}>
              {t('catalog.emptyServices')}
            </AppText>
          ) : null}
          {fixed.map(s => (
            <Card key={s.id} style={styles.row}>
              <ServiceInfo service={s} />
              <Stepper
                value={qtys[s.id] ?? 0}
                min={0}
                max={s.max_qty}
                onChange={n => setQtys(q => ({ ...q, [s.id]: n }))}
                labelMinus={t('catalog.stepper.minus', { name: tx(s.name) })}
                labelPlus={t('catalog.stepper.plus', { name: tx(s.name) })}
                testID={`stepper-${s.slug}`}
              />
            </Card>
          ))}
        </>
      ) : null}

      {seg === 'by_time' ? (
        byTime.length === 0 ? (
          <AppText variant="body" color={colors.textMuted}>
            {t('catalog.byTime.none')}
          </AppText>
        ) : (
          <>
            <AppText variant="caption" color={colors.textMuted}>
              {t('catalog.byTime.hint')}
            </AppText>
            {byTime.map((s: Service) => (
              <Pressable
                key={s.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: s.id === timeSvc?.id }}
                onPress={() => {
                  setTimeId(s.id);
                  setHours(s.min_qty);
                }}
                style={[styles.pick, s.id === timeSvc?.id && styles.pickOn]}
              >
                <ServiceInfo service={s} />
              </Pressable>
            ))}
            {timeSvc ? (
              <Card style={styles.row}>
                <AppText variant="bodySemibold" style={styles.flex}>
                  {t('catalog.byTime.hours')}
                </AppText>
                <Stepper
                  value={hrs}
                  min={timeSvc.min_qty}
                  max={timeSvc.max_qty}
                  onChange={setHours}
                  labelMinus={t('catalog.stepper.minus', {
                    name: t('catalog.byTime.hours'),
                  })}
                  labelPlus={t('catalog.stepper.plus', {
                    name: t('catalog.byTime.hours'),
                  })}
                  testID="stepper-hours"
                />
              </Card>
            ) : null}
          </>
        )
      ) : null}

      {seg === 'quote' ? (
        <Card style={styles.quoteCard} testID="quote-card-cta">
          <AppText variant="sectionTitleS">{t('catalog.quote.title')}</AppText>
          <AppText variant="body" color={colors.textMuted}>
            {t('catalog.quote.body')}
          </AppText>
          <PrimaryButton
            compact
            title={t('catalog.quote.cta')}
            onPress={() =>
              nav.navigate('QuoteRequest', { categorySlug: category.slug })
            }
            testID="quote-start"
          />
        </Card>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => setDescribe(true)}
        style={styles.notListed}
      >
        <AppText variant="bodySemibold" color={colors.marigoldText}>
          {t('catalog.notListed')}
        </AppText>
      </Pressable>
      {noted ? <Banner tone="success" message={t('describe.saved')} /> : null}
      <AppText variant="small" color={colors.textMuted}>
        {t('catalog.material')}
      </AppText>
      <DescribeSheet
        visible={describe}
        onClose={() => setDescribe(false)}
        onSave={() => setNoted(true)}
      />
    </Screen>
  );
}

/** Item count and total from the quote; surge label when present. */
export function Footer({
  state,
  countLabel,
  online,
  onContinue,
}: {
  state: FooterState;
  countLabel: string;
  online: boolean;
  onContinue: () => void;
}) {
  const { t } = useTranslation();
  const { tx } = useLang();
  return (
    <StickyFooter gutter={20}>
      <View style={styles.footerRow} testID="rate-footer">
        <View style={styles.flex}>
          {state.kind === 'empty' ? (
            <AppText variant="body" color={colors.textMuted}>
              {t('catalog.footer.empty')}
            </AppText>
          ) : (
            <>
              <AppText variant="caption" color={colors.textMuted}>
                {countLabel}
              </AppText>
              {state.kind === 'loading' ? (
                <AppText variant="body" color={colors.textMuted}>
                  {t('catalog.footer.loading')}
                </AppText>
              ) : null}
              {state.kind === 'error' ? (
                <AppText variant="bodySSemibold" color={colors.roseText}>
                  {online
                    ? t('catalog.footer.error')
                    : t('offline.needsInternet')}
                </AppText>
              ) : null}
              {state.kind === 'ready' ? (
                <>
                  <AppText variant="price" tabular testID="footer-total">
                    {formatPaise(state.totalPaise)}
                  </AppText>
                  <AppText variant="small" color={colors.textMuted}>
                    {t('catalog.footer.includesFee')}
                  </AppText>
                </>
              ) : null}
            </>
          )}
          {state.kind === 'ready' && state.surge ? (
            <View style={styles.surge}>
              <StatusPill tone="warning" dense label={tx(state.surge)} />
            </View>
          ) : null}
        </View>
        <PrimaryButton
          compact
          title={t('catalog.footer.cta')}
          disabled={state.kind !== 'ready'}
          onPress={onContinue}
          style={styles.cta}
          testID="rate-continue"
        />
      </View>
    </StickyFooter>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pick: {
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pickOn: { borderWidth: 2, borderColor: colors.ink },
  quoteCard: { gap: 8 },
  notListed: { minHeight: 44, justifyContent: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  surge: { alignSelf: 'flex-start', marginTop: 4 },
  cta: { minWidth: 130 },
});
