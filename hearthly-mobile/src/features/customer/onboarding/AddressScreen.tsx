import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Banner,
  PrimaryButton,
  Screen,
  StickyFooter,
  Title,
  TopBar,
} from '@/shared/components';
import { resetToCustomerApp } from '@/navigation/flow';
import { spacing } from '@/shared/theme';
import { isApiError } from '@/services/api';
import { saveOnboarding } from '@/features/auth/api';
import { authErrorMessage } from '@/features/auth/errors';
import { setProfile } from '@/features/auth/session';
import type { CustomerOnboardingParamList } from '@/types';
import AddressFields from '../AddressFields';
import {
  AddressErrors,
  emptyAddress,
  toAddressInput,
  validateAddress,
} from '../addressForm';

/** API field (POST /onboarding/customer details key) -> form field. */
const FIELD: Record<string, keyof AddressErrors> = {
  'address.society_name': 'society',
  'address.flat_no': 'flatNo',
  'address.house_no': 'houseNo',
  'address.area': 'area',
  'address.city': 'city',
  'address.pincode': 'pincode',
};

/** The API's field errors as form errors (it checks the same rules). */
export function serverAddressErrors(details: Record<string, unknown>): {
  fields: AddressErrors;
  other: string[];
} {
  const fields: AddressErrors = {};
  const other: string[] = [];
  for (const key of Object.keys(details)) {
    const f = FIELD[key];
    if (f) {
      fields[f] = f === 'pincode' ? 'pincode' : 'required';
    } else {
      other.push(key);
    }
  }
  return { fields, other };
}

/**
 * C05 (CUS-AUTH-05): flat or house, gate approval, location with manual
 * fallback. Saving sends the name and email from the previous step together
 * with the address (POST /onboarding/customer), then opens the app.
 */
export default function AddressScreen({
  navigation,
  route,
}: NativeStackScreenProps<CustomerOnboardingParamList, 'Address'>) {
  const { t, i18n } = useTranslation();
  const { fullName, email, referralCode } = route.params;
  const [form, setForm] = useState(emptyAddress);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (saving) {
      return;
    }
    const e = validateAddress(form);
    setErrors(e);
    setError(null);
    if (Object.keys(e).length > 0) {
      return;
    }
    setSaving(true);
    try {
      const saved = await saveOnboarding({
        full_name: fullName,
        email: email.trim() ? email.trim() : null,
        referral_code: referralCode ?? null,
        address: toAddressInput(form),
      });
      await setProfile(saved.profile);
      resetToCustomerApp();
    } catch (err) {
      if (isApiError(err) && err.code === 'VALIDATION_FAILED') {
        const { fields, other } = serverAddressErrors(err.details ?? {});
        setErrors(fields);
        setError(
          other.length > 0
            ? t('customer.address.checkName')
            : t('customer.address.checkDetails'),
        );
      } else if (isApiError(err) && err.status === 401) {
        // The session ended; the app has gone back to Welcome.
      } else if (isApiError(err) && err.code !== 'INTERNAL_SERVER_ERROR') {
        setError(
          authErrorMessage(err, t, i18n.language === 'hi' ? 'hi' : 'en'),
        );
      } else {
        setError(t('customer.address.saveFailed'));
      }
      setSaving(false);
    }
  };

  return (
    <Screen
      scroll
      gutter={spacing.signupGutter}
      gap={16}
      header={
        <TopBar
          onBack={() => navigation.goBack()}
          backLabel={t('common.back')}
          stepLabel={t('common.stepOf', { current: 2, total: 2 })}
          progress={{ current: 2, total: 2 }}
        />
      }
      footer={
        <StickyFooter>
          <PrimaryButton
            title={
              saving ? t('customer.address.saving') : t('customer.address.save')
            }
            loading={saving}
            onPress={save}
            testID="address-save"
          />
        </StickyFooter>
      }
    >
      <Title>{t('customer.address.title')}</Title>

      {error ? (
        <Banner tone="danger" message={error} testID="address-error" />
      ) : null}

      <AddressFields
        signup
        form={form}
        setForm={setForm}
        errors={errors}
        setErrors={setErrors}
      />
    </Screen>
  );
}
