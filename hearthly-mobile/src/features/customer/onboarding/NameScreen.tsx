import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StickyFooter,
  TextField,
  Title,
  TopBar,
} from '@/shared/components';
import { spacing } from '@/shared/theme';
import { resetToWelcome } from '@/navigation/flow';
import { signOut } from '@/features/auth/session';
import type { CustomerOnboardingParamList } from '@/types';
import { isValidEmail } from '../addressForm';

/** Same rule as the API (letters, digits and dashes, up to 32). */
export const isValidReferral = (s: string) =>
  /^[A-Za-z0-9-]{1,32}$/.test(s.trim());

/**
 * C04 (CUS-AUTH-04): name required, email optional, workers see first name
 * only. Saved together with the address on the next step, in one API call.
 */
export default function NameScreen({
  navigation,
}: NativeStackScreenProps<CustomerOnboardingParamList, 'Name'>) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [tried, setTried] = useState(false);
  const [referral, setReferral] = useState<string | null>(null);

  const nameError =
    tried && !name.trim() ? t('customer.profile.nameError') : null;
  const emailError =
    tried && email.trim() && !isValidEmail(email)
      ? t('customer.profile.emailError')
      : null;
  const referralInvalid = !!referral?.trim() && !isValidReferral(referral);
  const referralError =
    tried && referralInvalid ? t('customer.profile.referralError') : null;

  const next = () => {
    setTried(true);
    if (
      !name.trim() ||
      (email.trim() && !isValidEmail(email)) ||
      referralInvalid
    ) {
      return;
    }
    navigation.navigate('Address', {
      fullName: name.trim(),
      email: email.trim(),
      ...(referral?.trim() ? { referralCode: referral.trim() } : {}),
    });
  };

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={22}
      header={
        <TopBar
          // The first step has no screen behind it; back signs out.
          onBack={() => {
            resetToWelcome();
            signOut();
          }}
          backLabel={t('common.signOut')}
          stepLabel={t('common.stepOf', { current: 1, total: 2 })}
          progress={{ current: 1, total: 2 }}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton title={t('common.continue')} onPress={next} />
        </StickyFooter>
      }
    >
      <View style={styles.title}>
        <Title>{t('customer.profile.title')}</Title>
      </View>
      <TextField
        label={t('customer.profile.nameLabel')}
        placeholder={t('customer.profile.namePlaceholder')}
        helper={t('customer.profile.nameHelper')}
        error={nameError}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        autoFocus
      />
      <TextField
        label={t('customer.profile.emailLabel')}
        optionalLabel={t('common.optional')}
        placeholder={t('customer.profile.emailPlaceholder')}
        error={emailError}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <View style={styles.referral}>
        <AppText variant="bodySemibold">
          {t('customer.profile.referralTitle')}
        </AppText>
        {referral === null ? (
          <SecondaryButton
            compact
            title={t('customer.profile.referralAdd')}
            onPress={() => setReferral('')}
            style={styles.referralBtn}
            testID="referral-add"
          />
        ) : (
          <TextField
            label={t('customer.profile.referralLabel')}
            placeholder={t('customer.profile.referralPlaceholder')}
            error={referralError}
            value={referral}
            onChangeText={setReferral}
            autoCapitalize="characters"
            testID="referral-input"
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: 10 },
  referral: { gap: 8 },
  referralBtn: { alignSelf: 'flex-start' },
});
