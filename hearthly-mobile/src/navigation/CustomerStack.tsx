import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CustomerTabs from './CustomerTabs';
import CategoryScreen from '@/features/customer/catalog/CategoryScreen';
import AddressesScreen from '@/features/customer/account/AddressesScreen';
import AddressFormScreen from '@/features/customer/account/AddressFormScreen';
import DeleteAccountScreen from '@/features/customer/account/DeleteAccountScreen';
import PacksScreen from '@/features/customer/packs/PacksScreen';
import PackDetailScreen from '@/features/customer/packs/PackDetailScreen';
import JobSummaryScreen from '@/features/customer/booking/JobSummaryScreen';
import BookCookScreen from '@/features/customer/booking/BookCookScreen';
import PickTimeScreen from '@/features/customer/booking/PickTimeScreen';
import ReviewScreen from '@/features/customer/booking/ReviewScreen';
import {
  NoWorkerScreen,
  SearchingScreen,
} from '@/features/customer/booking/SearchingScreen';
import QuoteRequestScreen from '@/features/customer/booking/QuoteRequestScreen';
import CrewScreen from '@/features/customer/booking/CrewScreen';
import BookingDetailScreen from '@/features/customer/bookings/BookingDetailScreen';
import ReportProblemScreen from '@/features/customer/support/ReportProblemScreen';
import FaqTopicScreen from '@/features/customer/support/FaqTopicScreen';
import TicketsScreen from '@/features/customer/support/TicketsScreen';
import TicketDetailScreen from '@/features/customer/support/TicketDetailScreen';
import NotificationsScreen from '@/features/customer/notifications/NotificationsScreen';
import NotificationSettingsScreen from '@/features/customer/notifications/NotificationSettingsScreen';
import RegularHelpScreen from '@/features/customer/regular/RegularHelpScreen';
import RegularActionScreen from '@/features/customer/regular/RegularActionScreen';
import MandateScreen from '@/features/customer/regular/MandateScreen';
import TrackScreen from '@/features/customer/job/TrackScreen';
import SubstituteScreen from '@/features/customer/job/SubstituteScreen';
import RateScreen from '@/features/customer/job/RateScreen';
import PayScreen from '@/features/customer/pay/PayScreen';
import PaySuccessScreen from '@/features/customer/pay/PaySuccessScreen';
import type { CustomerStackParamList } from '@/types';

const Stack = createNativeStackNavigator<CustomerStackParamList>();

/** Tabs plus the screens pushed over them. */
export default function CustomerStack() {
  return (
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="Tabs" component={CustomerTabs} />
        <Stack.Screen name="Category" component={CategoryScreen} />
        <Stack.Screen name="Packs" component={PacksScreen} />
        <Stack.Screen name="Addresses" component={AddressesScreen} />
        <Stack.Screen name="AddressForm" component={AddressFormScreen} />
        <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
        <Stack.Screen name="JobSummary" component={JobSummaryScreen} />
        <Stack.Screen name="BookCook" component={BookCookScreen} />
        <Stack.Screen name="PickTime" component={PickTimeScreen} />
        <Stack.Screen name="Review" component={ReviewScreen} />
        <Stack.Screen
          name="Searching"
          component={SearchingScreen}
          options={{ gestureEnabled: false }}
        />
        <Stack.Screen name="NoWorker" component={NoWorkerScreen} />
        <Stack.Screen name="BookingDetail" component={BookingDetailScreen} />
        <Stack.Screen name="QuoteRequest" component={QuoteRequestScreen} />
        <Stack.Screen name="Crew" component={CrewScreen} />
        <Stack.Screen name="PackDetail" component={PackDetailScreen} />
        <Stack.Screen name="ReportProblem" component={ReportProblemScreen} />
        <Stack.Screen name="FaqTopic" component={FaqTopicScreen} />
        <Stack.Screen name="Tickets" component={TicketsScreen} />
        <Stack.Screen name="TicketDetail" component={TicketDetailScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen
          name="NotificationSettings"
          component={NotificationSettingsScreen}
        />
        <Stack.Screen name="RegularHelp" component={RegularHelpScreen} />
        <Stack.Screen name="RegularAction" component={RegularActionScreen} />
        <Stack.Screen name="Mandate" component={MandateScreen} />
        <Stack.Screen name="JobTrack" component={TrackScreen} />
        <Stack.Screen name="JobSubstitute" component={SubstituteScreen} />
        <Stack.Screen name="JobPay" component={PayScreen} />
        <Stack.Screen
          name="JobPaySuccess"
          component={PaySuccessScreen}
          options={{ gestureEnabled: false }}
        />
        <Stack.Screen name="JobRate" component={RateScreen} />
      </Stack.Navigator>
  );
}
