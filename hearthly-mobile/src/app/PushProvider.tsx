import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Banner } from '@/shared/components';
import { useAuth } from '@/features/auth/session';
import {
  startPush,
  stopPush,
  subscribeToPush,
  type PushNotice,
} from '@/services/push';

const SHOW_MS = 5000;

/**
 * Starts push while someone is signed in and deletes the token when they sign
 * out. A message that arrives while the app is open shows as a banner at the
 * top for a few seconds. Renders nothing otherwise.
 */
export function PushProvider() {
  const auth = useAuth();
  const userId = auth.status === 'signedIn' ? auth.user.id : null;
  const signedOut = auth.status === 'signedOut';
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<PushNotice | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const stop = subscribeToPush(n => {
      setNotice(n);
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => setNotice(null), SHOW_MS);
    });
    return () => {
      stop();
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      return;
    }
    let stop: (() => void) | null = null;
    let cancelled = false;
    startPush().then(s => {
      if (cancelled) {
        s();
      } else {
        stop = s;
      }
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [userId]);

  useEffect(() => {
    if (signedOut) {
      setNotice(null);
      stopPush();
    }
  }, [signedOut]);

  if (!notice) {
    return null;
  }
  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, { top: insets.top + 8 }]}
      testID="push-banner"
    >
      <Banner
        tone="info"
        title={notice.title || undefined}
        message={notice.body}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000 },
});
