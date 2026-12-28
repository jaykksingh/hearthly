import React from 'react';
import { StyleSheet, Text as RNText, TextProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  colors,
  hasDevanagari,
  resolveTextStyle,
  type,
  type TypeName,
} from '@/shared/theme';

export type AppTextProps = TextProps & {
  variant?: TypeName;
  color?: string;
  /** Prices and times use tabular figures. */
  tabular?: boolean;
  align?: 'left' | 'center' | 'right';
};

function childText(children: React.ReactNode): string {
  if (typeof children === 'string') {
    return children;
  }
  if (Array.isArray(children)) {
    return children.map(childText).join('');
  }
  return '';
}

/**
 * The one Text component. Applies the type token (font family per weight,
 * size, line height) and the Devanagari rules: line height >= 1.3, never
 * uppercase or letter-spaced (PLT-I18N-03).
 */
export function AppText({
  variant = 'body',
  color = colors.ink,
  tabular,
  align,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { i18n } = useTranslation();
  const devanagari =
    i18n.language === 'hi' || hasDevanagari(childText(children));
  const m = resolveTextStyle(type[variant], devanagari);
  return (
    <RNText
      {...rest}
      style={[
        m,
        { color },
        tabular && styles.tabular,
        align && { textAlign: align },
        style,
      ]}
    >
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
});

type Simple = Omit<AppTextProps, 'variant'>;

export const Title = (p: Simple) => <AppText variant="heroQuestion" {...p} />;
export const ScreenTitle = (p: Simple) => (
  <AppText variant="screenTitle" {...p} />
);
export const SectionTitle = (p: Simple) => (
  <AppText variant="sectionTitle" {...p} />
);
export const Body = ({ muted, ...p }: Simple & { muted?: boolean }) => (
  <AppText
    variant="body"
    color={muted ? colors.textMuted : colors.ink}
    {...p}
  />
);
export const Caption = ({
  muted = true,
  ...p
}: Simple & { muted?: boolean }) => (
  <AppText
    variant="caption"
    color={muted ? colors.textMuted : colors.ink}
    {...p}
  />
);
export const Eyebrow = (p: Simple) => (
  <AppText variant="eyebrow" color={colors.textMuted} {...p} />
);
