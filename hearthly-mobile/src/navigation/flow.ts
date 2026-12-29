import { navigationRef } from './navigationRef';
import type { RootStackParamList } from './types';

/**
 * The app flow. Sign-in and onboarding of customers and partners use
 * hearthly-api:
 *
 *   Welcome -> customer: Phone -> Otp -> (new: Name -> Address) -> CustomerApp
 *           -> partner:  PartnerLanguage -> PartnerPhoneOtp -> Trade
 *                        -> Identity (KYC) -> Upi -> PartnerReview -> PartnerApp
 *
 * Screens call these instead of reaching for navigators they do not belong
 * to. `reset*` clears the back stack (final steps, log out).
 */
export type RootRoute = keyof RootStackParamList;

const go = (name: RootRoute) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name);
  }
};

const reset = (name: RootRoute) => {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name }] });
  }
};

export const goCustomerOnboarding = () => go('CustomerOnboarding');

export const resetToWelcome = () => reset('Auth');
/** After sign-in of a customer with no name yet (Back must not return to the OTP). */
export const resetToCustomerOnboarding = () => reset('CustomerOnboarding');
export const resetToCustomerApp = () => reset('CustomerApp');
export const resetToPartnerApp = () => reset('PartnerApp');
export const resetToPartnerOnboarding = () => reset('PartnerOnboarding');
/** After sending the application (it cannot be edited any more, so no Back). */
export const resetToPartnerReview = () => reset('PartnerReview');

/** Opens what the API says comes next after sign-in (`next_step`). */
export const resetAfterSignIn = (
  nextStep: string,
  role: 'customer' | 'partner' | 'admin',
) => {
  if (role === 'partner') {
    reset(
      nextStep === 'home'
        ? 'PartnerApp'
        : nextStep === 'partner_review'
        ? 'PartnerReview'
        : 'PartnerOnboarding',
    );
  } else {
    reset(nextStep === 'home' ? 'CustomerApp' : 'CustomerOnboarding');
  }
};

/**
 * Demo switcher jumps: open a screen of a flow directly (nested params). It
 * resets the stack so the target mounts fresh and reads the demo flags.
 */
export const jump = <R extends RootRoute>(
  name: R,
  params?: RootStackParamList[R],
) => {
  if (navigationRef.isReady()) {
    const nested = params as { screen?: string; params?: unknown } | undefined;
    // Inside an app, keep Tabs underneath so Back returns to the tab bar.
    const route =
      (name === 'CustomerApp' || name === 'PartnerApp') &&
      nested?.screen &&
      nested.screen !== 'Tabs'
        ? {
            name,
            state: {
              index: 1,
              routes: [
                { name: 'Tabs' },
                { name: nested.screen, params: nested.params },
              ],
            },
          }
        : { name, params };
    navigationRef.reset({ index: 0, routes: [route as never] });
  }
};
