import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppText,
  Banner,
  Card,
  ConfirmDialog,
  EmptyState,
  OfflineState,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusPill,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { upsertAddress } from '../addressForm';
import {
  canDeleteAddress,
  removeAddress,
  withDefault,
} from '@/shared/lib/addresses';
import { colors } from '@/shared/theme';
import type { Address, CustomerStackParamList } from '@/types';
import { ADDRESSES } from '../data';
import { addressLine } from '../home/AddressSwitcher';

/** C30: saved addresses; add, edit, make default, delete (CUS-ACC-02). */
export default function AddressesScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'Addresses'>) {
  const { t } = useTranslation();
  const online = !demoFlags.offline;
  const [list, setList] = useState<Address[]>(ADDRESSES);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const pick = !!route.params?.pick;
  const selectedId = route.params?.selectedId;

  // An add or edit comes back from the form in params; this screen owns the list.
  const saved = route.params?.saved;
  useEffect(() => {
    if (saved) {
      setList(l => upsertAddress(l, saved));
      navigation.setParams({ saved: undefined });
    }
  }, [saved, navigation]);

  // Pick mode: hand the chosen address back to Review through params.
  const choose = (a: Address) =>
    navigation.navigate('Review', { address: a }, { merge: true, pop: true });
  const onlyOne = !canDeleteAddress(list);

  const makeDefault = (a: Address) => setList(l => withDefault(l, a.id));
  const confirmDelete = () => {
    if (deleting) {
      setList(l => removeAddress(l, deleting.id));
    }
    setDeleting(null);
  };

  let body: React.ReactNode;
  if (!online) {
    body = <OfflineState onRetry={() => {}} />;
  } else if (list.length === 0) {
    body = (
      <EmptyState icon="location" message={t('customer.addresses.empty')} />
    );
  } else {
    body = (
      <>
        {onlyOne ? (
          <Banner tone="neutral" message={t('customer.addresses.onlyOne')} />
        ) : null}
        {list.map(a => (
          <Card key={a.id} style={styles.card} testID={`address-${a.id}`}>
            <View style={styles.top}>
              <View style={styles.flex}>
                <AppText variant="bodySemibold">{a.label ?? ''}</AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  {addressLine(a)}
                </AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  {`${a.city} ${a.pincode}`}
                </AppText>
              </View>
              {a.is_default ? (
                <StatusPill
                  tone="success"
                  label={t('customer.addresses.default')}
                />
              ) : null}
            </View>
            {pick ? (
              <PrimaryButton
                compact
                title={
                  a.id === selectedId
                    ? t('customer.addresses.selected')
                    : t('customer.addresses.use')
                }
                onPress={() => choose(a)}
                testID={`use-${a.id}`}
              />
            ) : null}
            {pick ? null : (
              <View style={styles.actions}>
                <SecondaryButton
                  compact
                  title={t('customer.addresses.edit')}
                  disabled={!online}
                  onPress={() =>
                    navigation.navigate('AddressForm', { id: a.id, address: a })
                  }
                  style={styles.flex}
                />
                {!a.is_default ? (
                  <SecondaryButton
                    compact
                    title={t('customer.addresses.makeDefault')}
                    disabled={!online}
                    onPress={() => makeDefault(a)}
                    style={styles.flex}
                  />
                ) : null}
                <SecondaryButton
                  compact
                  title={t('customer.addresses.delete')}
                  testID={`delete-${a.id}`}
                  disabled={!online || onlyOne}
                  onPress={() => setDeleting(a)}
                  style={styles.flex}
                />
              </View>
            )}
          </Card>
        ))}
      </>
    );
  }

  return (
    <Screen
      scroll
      gap={14}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={
            pick
              ? t('customer.addresses.pickTitle')
              : t('customer.addresses.title')
          }
        />
      }
    >
      {!online ? (
        <Banner tone="neutral" message={t('customer.account.offlineNote')} />
      ) : null}
      {body}
      <PrimaryButton
        title={t('customer.addresses.add')}
        disabled={!online}
        onPress={() => navigation.navigate('AddressForm', {})}
      />
      <ConfirmDialog
        visible={!!deleting}
        title={t('customer.addresses.deleteTitle')}
        message={t('customer.addresses.deleteMessage')}
        keepLabel={t('customer.addresses.keep')}
        confirmLabel={t('customer.addresses.delete')}
        onKeep={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 12 },
  top: { flexDirection: 'row', gap: 10 },
  actions: { flexDirection: 'row', gap: 8 },
});
