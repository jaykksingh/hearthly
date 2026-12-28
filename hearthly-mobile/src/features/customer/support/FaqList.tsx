import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Icon } from '@/shared/components';
import { useLang } from '@/shared/hooks/useLang';
import { colors, radius } from '@/shared/theme';
import type { FaqItem } from './types';

/** Questions that open to show the answer. */
export default function FaqList({ items }: { items: FaqItem[] }) {
  const { tx } = useLang();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={styles.box}>
      {items.map((it, i) => {
        const on = open === it.id;
        return (
          <View
            key={it.id}
            style={i < items.length - 1 ? styles.divider : undefined}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              onPress={() => setOpen(on ? null : it.id)}
              style={styles.q}
              testID={`faq-${it.id}`}
            >
              <AppText variant="bodySemibold" style={styles.flex}>
                {tx(it.q)}
              </AppText>
              <Icon name={on ? 'dropdown' : 'next'} size={18} color={colors.textMuted} />
            </Pressable>
            {on ? (
              <AppText variant="bodyS" color={colors.textMuted} style={styles.a}>
                {tx(it.a)}
              </AppText>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  q: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  a: { paddingHorizontal: 16, paddingBottom: 14 },
});
