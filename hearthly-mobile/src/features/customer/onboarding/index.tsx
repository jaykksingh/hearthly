import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { CustomerOnboardingParamList } from '@/types';
import NameScreen from './NameScreen';
import AddressScreen from './AddressScreen';

const Stack = createNativeStackNavigator<CustomerOnboardingParamList>();

/** CUS-AUTH-04/05: new customers only. Returning customers never see this. */
export default function CustomerOnboarding() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="Name" component={NameScreen} />
      <Stack.Screen name="Address" component={AddressScreen} />
    </Stack.Navigator>
  );
}
