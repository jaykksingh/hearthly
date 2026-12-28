import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  OtpField,
  PrimaryButton,
  Screen,
  StickyFooter,
} from '@/shared/components';
import { localizeProper } from '@/shared/format';
import { useLang } from '@/shared/hooks/useLang';
import { colors } from '@/shared/theme';
import type { PartnerStackParamList } from '@/types';
import { partnerClip } from '../clips';
import { CustomerCard, ExecHeader } from './ExecParts';
import { MAX_CODE_TRIES, SAMPLE_JOB as job, START_CODE } from './data';
import { codeMatches, START_CODE_LENGTH } from './logic';

type Props = NativeStackScreenProps<PartnerStackParamList, 'StartCode'>;

/** P11 / PAR-JOB-02: arrived; type the 4-digit code the customer shows. */
export default function StartCodeScreen({ route, navigation }: Props) {
  const { assignmentId } = route.params;
  const { t } = useTranslation();
  const { lang, tx } = useLang();
  const [code, setCode] = useState('');
  const [fails, setFails] = useState(0);
  const locked = fails >= MAX_CODE_TRIES;
  const left = MAX_CODE_TRIES - fails;

  const submit = (value: string) => {
    if (locked || value.length !== START_CODE_LENGTH) {
      return;
    }
    if (codeMatches(value, START_CODE)) {
      navigation.replace('JobInProgress', {
        assignmentId,
        startedAt: Date.now(),
      });
      return;
    }
    setCode('');
    setFails(f => f + 1);
  };

  return (
    <Screen
      scroll
      gap={20}
      header={
        <ExecHeader
          title={t('partnerExec.startCode.title')}
          onBack={() => navigation.goBack()}
          onSos={() => navigation.navigate('Sos', { assignmentId })}
          clipUrl={partnerClip('partner_start_code')}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            variant="partner"
            title={t('partnerExec.startCode.start')}
            onPress={() => submit(code)}
            disabled={code.length !== START_CODE_LENGTH || locked}
            testID="start-job-button"
          />
        </StickyFooter>
      }
    >
      <Banner
        tone="success"
        title={t('partnerExec.startCode.atPlace')}
        message={t('partnerExec.startCode.near', {
          place: localizeProper(`${job.tower}, ${job.flat}`, lang),
        })}
      />
      <View style={styles.gap}>
        <AppText variant="heroQuestion">
          {t('partnerExec.startCode.heading')}
        </AppText>
        <AppText variant="bodyL" color={colors.textMuted}>
          {t('partnerExec.startCode.ask')}
        </AppText>
      </View>
      <OtpField
        partner
        length={START_CODE_LENGTH}
        value={code}
        onChange={setCode}
        onComplete={submit}
        error={fails > 0 && !locked}
        disabled={locked}
        autoFocus
        accessibilityLabel={t('partnerExec.startCode.boxes')}
        testID="start-code-input"
      />
      {fails > 0 && !locked ? (
        <AppText
          variant="captionSemibold"
          color={colors.roseText}
          testID="code-error"
        >
          {t('partnerExec.startCode.wrong', { n: left })}
        </AppText>
      ) : null}
      {locked ? (
        <Banner
          tone="danger"
          testID="code-locked"
          message={t('partnerExec.startCode.locked')}
        />
      ) : null}
      <CustomerCard
        name={t('partnerExec.startCode.noCode')}
        line={t('partnerExec.startCode.noCodeHint', { name: tx(job.customer) })}
        callNumber={job.customer_call_number}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: 6 } });
