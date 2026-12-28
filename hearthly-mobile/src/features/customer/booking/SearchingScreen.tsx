import React, { useEffect, useRef, useState } from 'react';
import { Animated, Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Card,
  Icon,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TopBar,
} from '@/shared/components';
import { env } from '@/config/env';
import { useLang } from '@/shared/hooks/useLang';
import { addressLine } from '../home/AddressSwitcher';
import { colors } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import { NEW_BOOKING_ID, getBooking } from '../data';
import { SEARCH_TICKS, SEARCH_TICK_MS } from './logic';
import PushPromptSheet from './PushPromptSheet';

type Props<T extends 'Searching' | 'NoWorker'> = NativeStackScreenProps<
  CustomerStackParamList,
  T
>;

/** A soft pulse while we look. Static for reduce-motion is handled by the OS. */
function Pulse() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] });
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] });
  return (
    <Animated.View style={[styles.pulse, { opacity, transform: [{ scale }] }]}>
      <Icon name="location" size={36} color={colors.marigoldText} />
    </Animated.View>
  );
}

/**
 * C11: a fake "finding worker" progress. Offers go out one by one on a local
 * timer, then the screen lands on the (static) assigned booking.
 */
export function SearchingScreen({ navigation, route }: Props<'Searching'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const { justBooked, draft, address, attempt } = route.params;
  const [offers, setOffers] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (offers + 1 >= SEARCH_TICKS) {
        navigation.replace('BookingDetail', {
          id: NEW_BOOKING_ID,
          justBooked,
        });
      } else {
        setOffers(offers + 1);
      }
    }, SEARCH_TICK_MS);
    return () => clearTimeout(timer);
  }, [offers, navigation, justBooked]);

  return (
    <Screen
      gap={16}
      header={<TopBar gutter={20} title={t('booking.searching.title')} />}
    >
      <View style={styles.center} testID="searching">
        <Pulse />
        <AppText variant="sectionTitle" align="center">
          {t('booking.searching.heading')}
        </AppText>
        <AppText variant="body" color={colors.textMuted} align="center">
          {t('booking.searching.body')}
        </AppText>
        {offers > 0 ? (
          <AppText variant="caption" color={colors.textMuted} align="center">
            {t('booking.searching.offers', { count: offers })}
          </AppText>
        ) : null}
      </View>
      <Card style={styles.steps} testID="searching-steps">
        {(['sent', 'asking', 'accepts'] as const).map((k, i) => {
          const state = i < 1 ? 'done' : i === 1 ? 'now' : 'todo';
          return (
            <View key={k} style={styles.stepRow}>
              <View
                style={[
                  styles.dot,
                  state === 'done' && styles.dotDone,
                  state === 'now' && styles.dotNow,
                ]}
              >
                {state === 'done' ? (
                  <Icon name="done" size={14} color={colors.white} />
                ) : null}
              </View>
              <View style={styles.stepText}>
                <AppText variant="bodySemibold">
                  {t(`booking.searching.steps.${k}`)}
                </AppText>
                {k === 'asking' ? (
                  <AppText variant="caption" color={colors.textMuted}>
                    {t('booking.searching.replied', { count: 0, total: 6 })}
                  </AppText>
                ) : null}
              </View>
            </View>
          );
        })}
      </Card>
      {draft ? (
        <AppText variant="caption" color={colors.textMuted} align="center">
          {[
            draft.categoryName ? tx(draft.categoryName) : null,
            draft.items.map(i => `${tx(i.name)} × ${i.qty}`).join(', ') || null,
            address ? addressLine(address) : null,
            attempt
              ? t('booking.searching.attempt', { count: attempt + 1 })
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      ) : null}
      <SecondaryButton
        compact
        title={t('booking.searching.view')}
        onPress={() =>
          navigation.replace('BookingDetail', {
            id: NEW_BOOKING_ID,
            justBooked,
          })
        }
      />
      <SecondaryButton
        compact
        title={t('booking.searching.cancelFree')}
        onPress={() => navigation.navigate('Tabs')}
        testID="searching-cancel"
      />
      <PushPromptSheet when={!!justBooked} />
    </Screen>
  );
}

/** C12: no worker found. Retry, change the time, or contact support. */
export function NoWorkerScreen({ navigation, route }: Props<'NoWorker'>) {
  const { t } = useTranslation();
  const { id, draft, address, attempt = 0 } = route.params;
  const b = getBooking(id);

  // Retry looks for a worker for the same booking: id, draft and address go
  // back to Searching in params.
  const retry = () =>
    navigation.replace('Searching', {
      id,
      draft,
      address,
      attempt: attempt + 1,
    });

  const support = () => {
    if (env.helpline) {
      Linking.openURL(`tel:${env.helpline}`);
    } else {
      navigation.navigate('Tabs');
    }
  };

  return (
    <Screen
      scroll
      gap={16}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.navigate('Tabs')}
          backLabel={t('common.back')}
          title={t('booking.noWorker.title')}
        />
      }
    >
      <View style={styles.center} testID="no-worker">
        <View style={styles.sorry}>
          <Icon name="warning" size={34} color={colors.roseText} />
        </View>
        <AppText variant="sectionTitle" align="center">
          {t('booking.noWorker.heading')}
        </AppText>
        <AppText variant="body" color={colors.textMuted} align="center">
          {t('booking.noWorker.body')}
        </AppText>
        {b ? (
          <AppText variant="captionSemibold" color={colors.textMuted}>
            {t('booking.noWorker.ref', { ref: b.ref })}
          </AppText>
        ) : null}
      </View>
      {b?.matching?.ops_still_trying ? (
        <Card>
          <AppText variant="caption" color={colors.textMuted}>
            {t('booking.noWorker.opsTrying')}
          </AppText>
        </Card>
      ) : null}
      <PrimaryButton
        title={t('booking.noWorker.retry')}
        onPress={retry}
        testID="no-worker-retry"
      />
      <SecondaryButton
        title={t('booking.noWorker.changeTime')}
        onPress={() =>
          navigation.navigate('PickTime', { rescheduleId: id, draft, address })
        }
      />
      <SecondaryButton
        title={t('booking.noWorker.support')}
        onPress={support}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  pulse: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.marigoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  steps: { gap: 14 },
  stepRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  stepText: { flex: 1 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  dotNow: { borderColor: colors.marigold },
  sorry: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
