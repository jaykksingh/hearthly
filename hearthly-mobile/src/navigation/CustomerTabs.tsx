import React from 'react';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import HomeScreen from '@/features/customer/home/HomeScreen';
import BookingsScreen from '@/features/customer/bookings/BookingsScreen';
import HelpScreen from '@/features/customer/help/HelpScreen';
import AccountScreen from '@/features/customer/account/AccountScreen';
import { BottomTabBar } from '@/shared/components';
import type { CustomerTabsParamList } from '@/types';

function CustomerTabBar(props: BottomTabBarProps) {
  const { t } = useTranslation();
  const tabs = {
    Home: { label: t('tabs.home'), icon: 'homeTab' as const },
    Bookings: { label: t('tabs.bookings'), icon: 'bookingsTab' as const },
    Help: { label: t('tabs.help'), icon: 'help' as const },
    Account: { label: t('tabs.account'), icon: 'account' as const },
  };
  return <BottomTabBar {...props} tabs={tabs} />;
}

// react-navigation calls `tabBar` as a plain function, so render the bar as a
// component here; passing a hook-using component directly breaks the rules of hooks.
const renderTabBar = (props: BottomTabBarProps) => <CustomerTabBar {...props} />;

const Tab = createBottomTabNavigator<CustomerTabsParamList>();

export default function CustomerTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, animation: 'shift' }}
      tabBar={renderTabBar}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Bookings" component={BookingsScreen} />
      <Tab.Screen name="Help" component={HelpScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}
