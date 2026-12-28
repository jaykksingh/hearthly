/**
 * Demo flags for the UI-only build. They replace the old static `flags.offline`
 * code flag and make rare states reachable: the Demo switcher (long press the
 * app version in Account / Profile) toggles them and jumps to the screen that
 * shows the state. This is a plain module-level object, not context or a
 * store: screens read it when they render, and the switcher remounts the
 * running app (a navigation reset) after a change.
 */
export type DemoFlags = {
  /** Every screen shows its OfflineState. */
  offline: boolean;
  /** Customer address "Use my current location" is denied. */
  locationDenied: boolean;
  /** Partner selfie camera permission is denied. */
  cameraDenied: boolean;
  /** The next customer UPI payment fails. */
  paymentFails: boolean;
  /** Notification inboxes are empty. */
  emptyInbox: boolean;
  /** The partner Aadhaar document is expired. */
  expiredDocument: boolean;
};

const initial: DemoFlags = {
  offline: false,
  locationDenied: false,
  cameraDenied: false,
  paymentFails: false,
  emptyInbox: false,
  expiredDocument: false,
};

export const demoFlags: DemoFlags = { ...initial };

export function setDemoFlag<K extends keyof DemoFlags>(
  key: K,
  value: DemoFlags[K],
) {
  demoFlags[key] = value;
}

export function resetDemoFlags() {
  Object.assign(demoFlags, initial);
}
