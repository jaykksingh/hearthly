import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { PartnerOnboardingParamList } from '@/types';
import TradeScreen from './TradeScreen';
import IdentityScreen from './IdentityScreen';
import UpiScreen from './UpiScreen';

const Stack = createNativeStackNavigator<PartnerOnboardingParamList>();

/** PAR-ONB-03 and PAR-KYC-01..04: Trade, then Identity (KYC), then UPI. */
export default function PartnerOnboarding() {
  return (
    <Stack.Navigator
      initialRouteName="Trade"
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="Trade" component={TradeScreen} />
      <Stack.Screen name="Identity" component={IdentityScreen} />
      <Stack.Screen name="Upi" component={UpiScreen} />
    </Stack.Navigator>
  );
}
