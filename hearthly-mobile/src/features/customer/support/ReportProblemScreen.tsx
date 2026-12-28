import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Icon,
  PrimaryButton,
  RadioCard,
  Screen,
  SecondaryButton,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { colors, radius, type } from '@/shared/theme';
import type { CustomerStackParamList } from '@/types';
import PhotoTile from '../PhotoTile';
import { NEXT_TICKET_REF, REPORT_CONTEXT } from './data';
import {
  MAX_REPORT_PHOTOS,
  validateReport,
  type ReportErrors,
} from './logic';
import type { ProblemCategory, ProblemResolution } from './types';

const CATEGORIES: ProblemCategory[] = [
  'work_quality',
  'damage',
  'overcharged',
  'behavior',
  'other',
];

/** C31 (CUS-SUP-02): report a problem from a booking. */
export default function ReportProblemScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'ReportProblem'>) {
  const { t } = useTranslation();
  const { tx } = useLang();
  const fromBooking = !!route.params?.bookingId;
  const [category, setCategory] = useState<ProblemCategory | null>(
    'work_quality',
  );
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState(1);
  const [resolution, setResolution] = useState<ProblemResolution>('rework');
  const [errors, setErrors] = useState<ReportErrors>({});
  const [sent, setSent] = useState(false);

  const send = () => {
    const e = validateReport({ category, description });
    setErrors(e);
    if (!Object.keys(e).length) {
      setSent(true);
    }
  };

  if (sent) {
    return (
      <Screen testID="report-sent" gap={14} contentStyle={styles.sent}>
        <View style={styles.sentIcon}>
          <Icon name="success" size={32} color={colors.leafText} />
        </View>
        <AppText variant="sectionTitle" align="center">
          {t('support.report.sentTitle')}
        </AppText>
        <AppText variant="body" color={colors.textMuted} align="center">
          {t('support.report.sentBody', { ref: NEXT_TICKET_REF })}
        </AppText>
        <PrimaryButton
          title={t('support.report.viewTicket')}
          onPress={() => navigation.replace('Tickets')}
          testID="report-view-tickets"
        />
        <SecondaryButton
          title={t('support.report.done')}
          onPress={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      gap={16}
      testID="report-screen"
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={t('support.report.title')}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            title={t('support.report.send')}
            onPress={send}
            testID="report-send"
          />
        </StickyFooter>
      }
    >
      <AppText variant="caption" color={colors.textMuted}>
        {fromBooking
          ? tx(REPORT_CONTEXT.booking_label)
          : t('support.report.general')}
      </AppText>

      <View style={styles.group} accessibilityRole="radiogroup">
        <AppText variant="bodySSemibold">{t('support.report.whatWrong')}</AppText>
        {CATEGORIES.map(c => (
          <RadioCard
            key={c}
            title={t(`support.report.cat.${c}`)}
            selected={category === c}
            onPress={() => setCategory(c)}
            testID={`report-cat-${c}`}
          />
        ))}
        {errors.category ? (
          <AppText variant="captionSemibold" color={colors.roseText}>
            {t('support.report.needCategory')}
          </AppText>
        ) : null}
      </View>

      <View style={styles.group}>
        <AppText variant="bodySSemibold">{t('support.report.tell')}</AppText>
        <TextInput
          testID="report-description"
          accessibilityLabel={t('support.report.tell')}
          placeholder={t('support.report.placeholder')}
          placeholderTextColor={colors.textMuted}
          value={description}
          onChangeText={setDescription}
          multiline
          textAlignVertical="top"
          style={[styles.area, errors.description && styles.areaError]}
        />
        {errors.description ? (
          <AppText variant="captionSemibold" color={colors.roseText}>
            {t('support.report.needDescription')}
          </AppText>
        ) : null}
      </View>

      <View style={styles.group}>
        <AppText variant="bodySSemibold">
          {t('support.report.photos')}{' '}
          <AppText variant="bodyS" color={colors.textMuted}>
            {t('common.optional')}
          </AppText>
        </AppText>
        <View style={styles.photos}>
          {Array.from({ length: photos }, (_, i) => (
            <PhotoTile
              key={i}
              label={`${t('support.report.photoLabel', { n: i + 1 })}. ${t('support.report.removeLabel')}`}
              caption={undefined}
              onPress={() => setPhotos(n => n - 1)}
            />
          ))}
          {photos < MAX_REPORT_PHOTOS ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('support.report.addLabel')}
              onPress={() => setPhotos(n => n + 1)}
              style={styles.addPhoto}
              testID="report-add-photo"
            >
              <Icon name="add" size={22} color={colors.textMuted} />
              <AppText variant="small" color={colors.textMuted}>
                {t('support.report.add')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.group} accessibilityRole="radiogroup">
        <AppText variant="bodySSemibold">{t('support.report.want')}</AppText>
        <View style={styles.two}>
          {(['rework', 'refund'] as const).map(r => {
            const on = resolution === r;
            return (
              <Pressable
                key={r}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setResolution(r)}
                style={[styles.choice, on && styles.choiceOn]}
                testID={`report-res-${r}`}
              >
                {on ? (
                  <Icon name="done" size={18} color={colors.leafText} strokeWidth={2.5} />
                ) : null}
                <AppText
                  variant={on ? 'bodySemibold' : 'body'}
                  color={on ? colors.leafText : colors.ink}
                >
                  {t(`support.report.${r}`)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Banner tone="neutral" icon="time" message={t('support.report.sla')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  area: {
    minHeight: 110,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: type.body.family,
    fontSize: type.body.size,
    lineHeight: 24,
    color: colors.ink,
  },
  areaError: { borderColor: colors.rose },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  addPhoto: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  two: { flexDirection: 'row', gap: 10 },
  choice: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  choiceOn: {
    borderWidth: 2,
    borderColor: colors.leaf,
    backgroundColor: colors.leafSoft,
  },
  sent: { flex: 1, justifyContent: 'center', alignItems: 'stretch' },
  sentIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.leafSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
