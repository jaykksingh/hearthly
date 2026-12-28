/**
 * @format
 */
// Hermes on Android has no Intl.PluralRules; i18next needs it for _one/_other keys.
import 'intl-pluralrules';
import { AppRegistry } from 'react-native';
import { registerBackgroundPushHandler } from './src/services/push';
import App from './src/app/App';
import { name as appName } from './app.json';

// At module scope, so messages that arrive while the app is closed run it.
registerBackgroundPushHandler();

AppRegistry.registerComponent(appName, () => App);
