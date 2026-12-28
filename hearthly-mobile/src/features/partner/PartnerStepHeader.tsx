import React from 'react';
import { useTranslation } from 'react-i18next';
import { ListenButton, TopBar } from '@/shared/components';

/**
 * PAR-ONB-04: every onboarding step shows StepProgress ("चरण n / 4") and a
 * ListenButton that plays the Hindi instructions for the screen.
 */
export function PartnerStepHeader({
  step,
  clip,
  onBack,
}: {
  step: number;
  clip: string;
  onBack?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <TopBar
      onBack={onBack}
      backLabel={t('common.back')}
      stepLabel={t('common.stepOfPartner', { current: step, total: 4 })}
      right={<ListenButton clipUrl={clip} />}
      progress={{ current: step, total: 4, partner: true }}
    />
  );
}
