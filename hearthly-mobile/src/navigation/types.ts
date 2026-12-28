import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type {
  CustomerOnboardingParamList,
  CustomerStackParamList,
  CustomerTabsParamList,
  PartnerOnboardingParamList,
  PartnerStackParamList,
} from '@/types';
import type { ReviewStatus } from '@/features/partner/types';

/** A customer tab screen: can switch tabs and push stack screens. */
export type CustomerNav = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabsParamList>,
  NativeStackNavigationProp<CustomerStackParamList>
>;

/** Top-level screens of the static flow (see RootNavigator). */
export type RootStackParamList = {
  Auth: undefined;
  CustomerOnboarding: NavigatorScreenParams<CustomerOnboardingParamList> | undefined;
  PartnerOnboarding: NavigatorScreenParams<PartnerOnboardingParamList> | undefined;
  /** `status` opens the sample in that state (Demo switcher). */
  PartnerReview: { status?: ReviewStatus } | undefined;
  CustomerApp: NavigatorScreenParams<CustomerStackParamList> | undefined;
  PartnerApp: NavigatorScreenParams<PartnerStackParamList> | undefined;
};
