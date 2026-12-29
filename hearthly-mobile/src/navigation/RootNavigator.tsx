import React, { useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';
import CustomerOnboarding from '@/features/customer/onboarding';
import PartnerOnboarding from '@/features/partner/onboarding';
import ReviewScreen from '@/features/partner/ReviewScreen';
import { getAuthState, type AuthState } from '@/features/auth/session';
import { withHeaderTone } from '@/shared/components';
import AuthStack from './AuthStack';
import CustomerStack from './CustomerStack';
import PartnerStack from './PartnerStack';
import { navigationRef } from './navigationRef';
import type { RootStackParamList } from './types';

const Root = createNativeStackNavigator<RootStackParamList>();

// The partner app keeps its own (plain) headers; customer screens use the
// brand bar (see HeaderTone.tsx).
const PartnerOnboardingPlain = withHeaderTone('plain', PartnerOnboarding);
const PartnerReviewPlain = withHeaderTone('plain', ReviewScreen);
const PartnerAppPlain = withHeaderTone('plain', PartnerStack);

/**
 * Where the app opens (CUS-AUTH-01/06/07): a customer signed in on this phone
 * goes straight to Home, or to onboarding if they have not given a name yet; a
 * partner goes to Home once approved, else to their application; everyone else
 * starts on Welcome.
 */
export function initialRouteFor(auth: AuthState): keyof RootStackParamList {
  if (auth.status !== 'signedIn') {
    return 'Auth';
  }
  if (auth.profile.role === 'partner') {
    const status = auth.partner?.status ?? 'draft';
    return status === 'approved'
      ? 'PartnerApp'
      : status === 'draft'
      ? 'PartnerOnboarding'
      : 'PartnerReview';
  }
  return auth.profile.full_name ? 'CustomerApp' : 'CustomerOnboarding';
}

/**
 * Top-level flow. Each step moves on to the next, and the final steps (and log
 * out) use `navigation.reset` so Back never returns to a finished flow.
 *
 *   Auth (Welcome) -> customer: Phone -> Otp -> CustomerOnboarding (Name ->
 *   Address, new customers only) -> CustomerApp
 *   Auth (Welcome) -> partner: PartnerLanguage -> PartnerPhoneOtp ->
 *   PartnerOnboarding (Trade -> Identity -> Upi) -> PartnerReview -> PartnerApp
 *
 * Sign-in and onboarding use hearthly-api on both sides; the apps behind them
 * still show sample data. See `flow.ts` for the helpers screens call.
 */
export default function RootNavigator() {
  // Decided once, when the app opens (App restores the session first).
  const [initial] = useState(() => initialRouteFor(getAuthState()));
  return (
    <NavigationContainer ref={navigationRef}>
      <Root.Navigator
        initialRouteName={initial}
        screenOptions={{ headerShown: false, animation: 'fade' }}
      >
        <Root.Screen name="Auth" component={AuthStack} />
        <Root.Screen name="CustomerOnboarding" component={CustomerOnboarding} />
        <Root.Screen
          name="PartnerOnboarding"
          component={PartnerOnboardingPlain}
        />
        <Root.Screen name="PartnerReview" component={PartnerReviewPlain} />
        <Root.Screen
          name="CustomerApp"
          component={CustomerStack}
          options={{ gestureEnabled: false }}
        />
        <Root.Screen
          name="PartnerApp"
          component={PartnerAppPlain}
          options={{ gestureEnabled: false }}
        />
      </Root.Navigator>
    </NavigationContainer>
  );
}
