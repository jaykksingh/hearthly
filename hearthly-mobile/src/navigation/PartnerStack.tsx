import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PartnerTabs from './PartnerTabs';
import EditDetailsScreen from '@/features/partner/profile/EditDetailsScreen';
import OfferScreen from '@/features/partner/jobs/OfferScreen';
import JobDetailScreen from '@/features/partner/jobs/JobDetailScreen';
import CallOffScreen from '@/features/partner/jobs/CallOffScreen';
import AvailabilityScreen from '@/features/partner/jobs/AvailabilityScreen';
import PayoutsScreen from '@/features/partner/earnings/PayoutsScreen';
import RatingsScreen from '@/features/partner/ratings/RatingsScreen';
import NotificationsScreen from '@/features/partner/notifications/NotificationsScreen';
import RegularClientsScreen from '@/features/partner/growth/RegularClientsScreen';
import TrainingScreen from '@/features/partner/growth/TrainingScreen';
import ReferralScreen from '@/features/partner/growth/ReferralScreen';
import OnTheWayScreen from '@/features/partner/execution/OnTheWayScreen';
import StartCodeScreen from '@/features/partner/execution/StartCodeScreen';
import InProgressScreen from '@/features/partner/execution/InProgressScreen';
import MaterialBillScreen from '@/features/partner/execution/MaterialBillScreen';
import JobDoneScreen from '@/features/partner/execution/JobDoneScreen';
import RateCustomerScreen from '@/features/partner/execution/RateCustomerScreen';
import SosScreen from '@/features/partner/sos/SosScreen';
import type { PartnerStackParamList } from '@/types';

const Stack = createNativeStackNavigator<PartnerStackParamList>();

/** Partner tabs plus screens pushed over them. */
export default function PartnerStack() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="Tabs" component={PartnerTabs} />
      <Stack.Screen name="EditDetails" component={EditDetailsScreen} />
      <Stack.Screen
        name="Offer"
        component={OfferScreen}
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} />
      <Stack.Screen name="CallOff" component={CallOffScreen} />
      <Stack.Screen name="Availability" component={AvailabilityScreen} />
      <Stack.Screen name="Payouts" component={PayoutsScreen} />
      <Stack.Screen name="Ratings" component={RatingsScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="RegularClients" component={RegularClientsScreen} />
      <Stack.Screen name="Training" component={TrainingScreen} />
      <Stack.Screen name="Referral" component={ReferralScreen} />
      <Stack.Screen name="OnTheWay" component={OnTheWayScreen} />
      <Stack.Screen name="StartCode" component={StartCodeScreen} />
      <Stack.Screen name="JobInProgress" component={InProgressScreen} />
      <Stack.Screen name="MaterialBill" component={MaterialBillScreen} />
      <Stack.Screen name="JobDone" component={JobDoneScreen} />
      <Stack.Screen name="RateCustomer" component={RateCustomerScreen} />
      <Stack.Screen
        name="Sos"
        component={SosScreen}
        options={{ animation: 'slide_from_bottom' }}
      />
    </Stack.Navigator>
  );
}
