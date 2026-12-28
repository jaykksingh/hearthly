import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Avatar,
  Banner,
  Card,
  Screen,
  SegmentedControl,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { formatPhone } from '@/shared/format';
import { setLanguage } from '@/shared/i18n/language';
import { colors } from '@/shared/theme';
import LogoutButton from '@/features/common/LogoutButton';
import SettingsRow from '@/features/common/SettingsRow';
import type { CustomerNav } from '@/navigation/types';
import type { Language } from '@/types';
import VersionLabel from '@/features/common/DemoSwitcher';
import { ADDRESSES, PROFILE } from '../data';
import { REGULAR_HELP } from '../regular/data';

/**
 * C29: name and phone, language, WhatsApp opt-in, saved addresses,
 * notifications, help, delete account and log out (CUS-ACC-01..05).
 */
export default function AccountScreen() {
  const { t, i18n } = useTranslation();
  const nav = useNavigation<CustomerNav>();
  const online = !demoFlags.offline;
  const [whatsapp, setWhatsapp] = useState(PROFILE.whatsappOptIn);

  return (
    <Screen
      scroll
      gap={14}
      header={<TopBar title={t('customer.account.title')} gutter={20} />}
    >
      <Card style={styles.who}>
        <Avatar name={PROFILE.name} size={52} />
        <View style={styles.flex}>
          <AppText variant="bodyLBold">{PROFILE.name}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {formatPhone(PROFILE.phone)}
          </AppText>
        </View>
      </Card>

      {!online ? (
        <Banner tone="neutral" message={t('customer.account.offlineNote')} />
      ) : null}

      <View style={styles.group}>
        <AppText variant="bodySSemibold">{t('language.label')}</AppText>
        <SegmentedControl<Language>
          value={i18n.language === 'hi' ? 'hi' : 'en'}
          onChange={l => setLanguage(l)}
          options={[
            { value: 'en', label: t('language.english') },
            { value: 'hi', label: t('language.hindi') },
          ]}
        />
      </View>

      <SettingsRow
        icon="help"
        label={t('customer.account.whatsapp')}
        note={t('customer.account.whatsappHelp')}
        toggle={{ value: whatsapp, onChange: setWhatsapp }}
        disabled={!online}
        testID="whatsapp-row"
      />

      <SettingsRow
        icon="location"
        label={t('customer.account.addresses')}
        note={String(ADDRESSES.length)}
        onPress={() => nav.navigate('Addresses')}
      />
      <SettingsRow
        icon="earnings"
        label={t('customer.account.payments')}
        onPress={() => nav.navigate('Mandate', { id: REGULAR_HELP[0].id })}
        testID="row-payments"
      />
      <SettingsRow
        icon="cook"
        label={t('customer.account.regular')}
        onPress={() => nav.navigate('RegularHelp', { id: REGULAR_HELP[0].id })}
        testID="row-regular"
      />
      <SettingsRow
        icon="bell"
        label={t('customer.account.notifications')}
        onPress={() => nav.navigate('Notifications')}
      />
      <SettingsRow
        icon="help"
        label={t('customer.account.help')}
        onPress={() => nav.navigate('Help')}
      />
      <SettingsRow
        icon="lock"
        label={t('customer.account.terms')}
        onPress={() => nav.navigate('Help')}
        testID="row-terms"
      />
      <SettingsRow
        icon="trash"
        label={t('customer.account.deleteAccount')}
        onPress={() => nav.navigate('DeleteAccount')}
      />

      <LogoutButton />
      <VersionLabel role="customer" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  group: { gap: 8 },
});
