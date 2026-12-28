import React, { createContext, useContext } from 'react';
import { barColors, colors } from '@/shared/theme';

/**
 * How screens draw their top bar:
 * - brand (default, customer app): the bar and the status bar area are brand
 *   ink, with light content;
 * - plain (partner app): as before, on the screen background.
 * Navigators wrap their screens in a provider; Screen and TopBar read it.
 */
export type HeaderTone = 'brand' | 'plain';

const HeaderToneContext = createContext<HeaderTone>('brand');

export function HeaderToneProvider({
  tone,
  children,
}: {
  tone: HeaderTone;
  children: React.ReactNode;
}) {
  return (
    <HeaderToneContext.Provider value={tone}>
      {children}
    </HeaderToneContext.Provider>
  );
}

export const useHeaderTone = () => useContext(HeaderToneContext);

/** Wraps a screen component so its bar is drawn in `tone`. */
export function withHeaderTone<P extends object>(
  tone: HeaderTone,
  Component: React.ComponentType<P>,
) {
  const Wrapped = (props: P) => (
    <HeaderToneProvider tone={tone}>
      <Component {...props} />
    </HeaderToneProvider>
  );
  Wrapped.displayName = `withHeaderTone(${
    Component.displayName ?? Component.name
  })`;
  return Wrapped;
}

/** Colours for content placed in the top bar (titles, icons, links). */
export function useBarColors() {
  const tone = useHeaderTone();
  return tone === 'brand'
    ? barColors
    : {
        background: 'transparent',
        foreground: colors.ink,
        muted: colors.textMuted,
        accent: colors.marigoldText,
        track: colors.border,
      };
}
