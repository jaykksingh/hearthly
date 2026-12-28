import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import WelcomeScreen from '@/features/auth/WelcomeScreen';
import PhoneScreen from '@/features/auth/PhoneScreen';
import OtpScreen from '@/features/auth/OtpScreen';
import PartnerLanguageScreen from '@/features/auth/PartnerLanguageScreen';
import PartnerPhoneOtpScreen from '@/features/auth/PartnerPhoneOtpScreen';
import { withHeaderTone } from '@/shared/components';
import type { AuthStackParamList } from '@/types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

// Partner sign-up keeps its own (plain) headers.
const PartnerLanguagePlain = withHeaderTone('plain', PartnerLanguageScreen);
const PartnerPhoneOtpPlain = withHeaderTone('plain', PartnerPhoneOtpScreen);

export default function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Phone" component={PhoneScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
      <Stack.Screen name="PartnerLanguage" component={PartnerLanguagePlain} />
      <Stack.Screen name="PartnerPhoneOtp" component={PartnerPhoneOtpPlain} />
    </Stack.Navigator>
  );
}
