import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Banner,
  PrimaryButton,
  Screen,
  StickyFooter,
  TopBar,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import type { CustomerStackParamList } from '@/types';
import AddressFields from '../AddressFields';
import {
  AddressErrors,
  AddressForm,
  addressToForm,
  emptyAddress,
  formToAddress,
  validateAddress,
} from '../addressForm';
import { ADDRESSES } from '../data';

/** Add or edit a saved address with the onboarding form plus society search. */
export default function AddressFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'AddressForm'>) {
  const { t } = useTranslation();
  const online = !demoFlags.offline;
  const id = route.params?.id;
  // The address being edited arrives in params (the list owner holds the
  // edits); the id lookup is the fallback for a direct open.
  const existing =
    route.params?.address ??
    (id ? ADDRESSES.find(a => a.id === id) : undefined);
  const [form, setForm] = useState<AddressForm>(
    existing ? addressToForm(existing) : emptyAddress(),
  );
  const [errors, setErrors] = useState<AddressErrors>({});

  // A valid form returns the saved address to the list through params.
  const save = () => {
    const e = validateAddress(form);
    setErrors(e);
    if (Object.keys(e).length === 0) {
      navigation.navigate(
        'Addresses',
        { saved: formToAddress(form, existing) },
        { merge: true, pop: true },
      );
    }
  };

  return (
    <Screen
      scroll
      gap={16}
      header={
        <TopBar
          gutter={20}
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          title={
            id
              ? t('customer.addresses.editTitle')
              : t('customer.addresses.addTitle')
          }
        />
      }
      footer={
        <StickyFooter gutter={20}>
          {!online ? (
            <Banner
              tone="neutral"
              message={t('customer.account.offlineNote')}
            />
          ) : null}
          <PrimaryButton
            title={t('customer.addresses.save')}
            disabled={!online}
            onPress={save}
          />
        </StickyFooter>
      }
    >
      <AddressFields
        form={form}
        setForm={setForm}
        errors={errors}
        setErrors={setErrors}
        societySearch
        showLabel
      />
    </Screen>
  );
}
