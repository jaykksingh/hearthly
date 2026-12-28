import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog, SecondaryButton } from '@/shared/components';
import { resetToWelcome } from '@/navigation/flow';
import { signOut } from '@/features/auth/session';

/**
 * Log out behind a confirm dialog (CUS-AUTH-07): forgets the session on this
 * phone, asks the API to end it, and resets the flow to Welcome.
 */
export default function LogoutButton() {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  const logout = () => {
    setConfirming(false);
    resetToWelcome();
    signOut();
  };

  return (
    <>
      <SecondaryButton
        title={t('common.signOut')}
        onPress={() => setConfirming(true)}
      />
      <ConfirmDialog
        visible={confirming}
        title={t('customer.account.logoutTitle')}
        message={t('customer.account.logoutMessage')}
        keepLabel={t('customer.account.keep')}
        confirmLabel={t('customer.account.confirm')}
        onKeep={() => setConfirming(false)}
        onConfirm={logout}
      />
    </>
  );
}
