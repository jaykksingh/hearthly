import React from 'react';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import HomeScreen from '@/features/partner/home/HomeScreen';
import JobsScreen from '@/features/partner/jobs/JobsScreen';
import EarningsScreen from '@/features/partner/earnings/EarningsScreen';
import ProfileScreen from '@/features/partner/profile/ProfileScreen';
import { BottomTabBar } from '@/shared/components';
import type { PartnerTabsParamList } from '@/types';

function PartnerTabBar(props: BottomTabBarProps) {
  const { t } = useTranslation();
  const tabs = {
    Home: { label: t('tabs.partnerHome'), icon: 'homeTab' as const },
    Jobs: { label: t('tabs.partnerJobs'), icon: 'bookingsTab' as const },
    Earnings: { label: t('tabs.partnerEarnings'), icon: 'earnings' as const },
    Profile: { label: t('tabs.partnerProfile'), icon: 'account' as const },
  };
  return <BottomTabBar {...props} tabs={tabs} partner />;
}

// react-navigation calls `tabBar` as a plain function, so render the bar as a
// component here; passing a hook-using component directly breaks the rules of hooks.
const renderTabBar = (props: BottomTabBarProps) => <PartnerTabBar {...props} />;

const Tab = createBottomTabNavigator<PartnerTabsParamList>();

export default function PartnerTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, animation: 'shift' }}
      tabBar={renderTabBar}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Jobs" component={JobsScreen} />
      <Tab.Screen name="Earnings" component={EarningsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
