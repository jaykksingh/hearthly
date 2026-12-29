import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '@/shared/i18n';
import { initLanguage } from '@/shared/i18n/language';
import RootNavigator from '@/navigation/RootNavigator';
import { initReduceMotion } from '@/shared/components';
import { resetToWelcome } from '@/navigation/flow';
import { PushProvider } from './PushProvider';
import { fetchMe } from '@/features/auth/api';
import {
  getAuthState,
  onSessionEnded,
  restoreSession,
  setProfile,
} from '@/features/auth/session';

export default function App() {
  const [ready, setReady] = useState(false);

  // Apply the persisted language and restore the session before the first
  // screen (no flash of English, no flash of Welcome for a signed-in person).
  useEffect(() => {
    onSessionEnded(resetToWelcome);
    Promise.all([initLanguage(), restoreSession(), initReduceMotion()]).finally(
      () => setReady(true),
    );
    return () => onSessionEnded(null);
  }, []);

  // Refresh the saved profile once the app is up. Offline is fine (the saved
  // one is used); a session the API no longer accepts goes back to Welcome.
  useEffect(() => {
    if (ready && getAuthState().status === 'signedIn') {
      fetchMe()
        .then(me => setProfile(me.profile, me.partner))
        .catch(() => {});
    }
  }, [ready]);

  return (
    <SafeAreaProvider>
      {/* Each screen sets its status bar style when it gains focus. */}
      {ready ? <RootNavigator /> : null}
      {ready ? <PushProvider /> : null}
    </SafeAreaProvider>
  );
}
