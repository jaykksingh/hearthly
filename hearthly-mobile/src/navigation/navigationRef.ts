import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

/** Lets code outside a screen's own navigator (flow.ts) navigate or reset. */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
