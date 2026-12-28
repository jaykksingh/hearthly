import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  BottomSheet,
  PrimaryButton,
  SecondaryButton,
} from '@/shared/components';
import { colors } from '@/shared/theme';

/**
 * Shown right after a booking: explains why notifications help. UI-only for
 * now; "Turn on" just closes the sheet (no permission request is made).
 */
export default function PushPromptSheet({ when }: { when: boolean }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (when) {
      setVisible(true);
    }
  }, [when]);

  const close = () => setVisible(false);

  return (
    <BottomSheet visible={visible} onClose={close} title={t('booking.push.title')}>
      <AppText variant="body" color={colors.textMuted}>
        {t('booking.push.body')}
      </AppText>
      <PrimaryButton
        sheet
        title={t('booking.push.allow')}
        onPress={close}
        testID="push-allow"
      />
      <SecondaryButton compact title={t('booking.push.later')} onPress={close} />
    </BottomSheet>
  );
}
