import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  BottomSheet,
  StatusPill,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { colors, radius } from '@/shared/theme';
import type { Address } from '@/types';
import { ADDRESSES } from '../data';

/** One-line description of an address, for rows and the Home header. */
export function addressLine(a: Address): string {
  const place =
    a.kind === 'flat'
      ? [a.society_name, a.tower && `${a.tower}-${a.flat_no ?? ''}`.trim()]
      : [a.house_no, a.street];
  return [...place, a.area].filter(Boolean).join(', ');
}

/** Address switcher sheet (CUS-HOME-01): lists addresses, picks the default. */
export default function AddressSwitcher({
  visible,
  onClose,
  onChanged,
}: {
  visible: boolean;
  onClose: () => void;
  /** Called with the address picked as the new default. */
  onChanged: (a: Address) => void;
}) {
  const { t } = useTranslation();
  const online = !demoFlags.offline;
  const [list, setList] = useState<Address[]>(ADDRESSES);

  const choose = (a: Address) => {
    if (!a.is_default) {
      const next = { ...a, is_default: true };
      setList(l => l.map(x => ({ ...x, is_default: x.id === a.id })));
      onChanged(next);
    }
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('switcher.title')}>
      {!online ? (
        <Banner tone="neutral" message={t('offline.needsInternet')} />
      ) : null}
      {list.length === 0 ? (
        <AppText variant="body" color={colors.textMuted}>
          {t('switcher.empty')}
        </AppText>
      ) : null}
      {list.map(a => (
        <Pressable
          key={a.id}
          accessibilityRole="radio"
          accessibilityState={{
            selected: a.is_default,
            disabled: !online,
          }}
          disabled={!online}
          onPress={() => choose(a)}
          style={[
            styles.row,
            a.is_default && styles.rowOn,
            !online && styles.off,
          ]}
        >
          <View style={styles.flex}>
            <AppText variant="bodySemibold">{a.label ?? ''}</AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {addressLine(a)}
            </AppText>
          </View>
          {a.is_default ? (
            <StatusPill tone="success" label={t('switcher.current')} />
          ) : null}
        </Pressable>
      ))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowOn: { borderWidth: 2, borderColor: colors.ink },
  off: { opacity: 0.5 },
});
