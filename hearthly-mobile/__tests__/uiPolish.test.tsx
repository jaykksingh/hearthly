/**
 * The customer app's look and feel: the brand top bar and status bar, the
 * bottom tab bar, the clear button in text fields, the entry motion and the
 * Home header.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { StatusBar, StyleSheet, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import '@/shared/i18n';
import i18n from '@/shared/i18n';
import {
  BottomTabBar,
  HeaderToneProvider,
  OtpField,
  PhoneField,
  PrimaryButton,
  Reveal,
  Screen,
  TextField,
  TopBar,
} from '@/shared/components';
import { barColors, colors, naturalLineHeight } from '@/shared/theme';
import HomeScreen from '../src/features/customer/home/HomeScreen';

jest.mock('@/navigation/flow', () => ({
  resetToCustomerApp: jest.fn(),
  resetToWelcome: jest.fn(),
}));

type R = ReactTestRenderer.ReactTestRenderer;
const { act } = ReactTestRenderer;
const mounted: R[] = [];
const render = async (el: React.ReactElement) => {
  let r!: R;
  await act(async () => {
    r = ReactTestRenderer.create(el);
  });
  mounted.push(r);
  return r;
};
afterEach(async () => {
  await act(async () => {
    mounted.splice(0).forEach(r => r.unmount());
  });
  jest.restoreAllMocks();
});
const byId = (r: R, id: string) => r.root.findAll(n => n.props?.testID === id);
/** Only the native views (a component and its view share a testID). */
const hostById = (r: R, id: string) =>
  byId(r, id).filter(n => typeof (n.type as unknown) === 'string');
const flat = (style: unknown) =>
  StyleSheet.flatten(style as never) as Record<string, unknown>;

describe('top bar and status bar', () => {
  it('a screen with a header gets the brand bar, which also covers the status bar', async () => {
    const setBarStyle = jest.spyOn(StatusBar, 'setBarStyle');
    const r = await render(
      <Screen header={<TopBar title="Bookings" onBack={() => {}} />}>
        <Text>body</Text>
      </Screen>,
    );
    const bar = byId(r, 'brand-bar')[0];
    expect(bar).toBeDefined();
    expect(flat(bar.props.style).backgroundColor).toBe(colors.ink);
    // The title is light on the dark bar.
    const title = r.root.findAll(
      n => (n.type as unknown) === 'Text' && n.children.join('') === 'Bookings',
    )[0];
    expect(flat(title.props.style).color).toBe(barColors.foreground);
    expect(setBarStyle).toHaveBeenLastCalledWith('light-content', true);
  });

  it('no header: no bar and a dark status bar', async () => {
    const setBarStyle = jest.spyOn(StatusBar, 'setBarStyle');
    const r = await render(
      <Screen>
        <Text>body</Text>
      </Screen>,
    );
    expect(hostById(r, 'brand-bar')).toHaveLength(0);
    expect(setBarStyle).toHaveBeenLastCalledWith('dark-content', true);
  });

  it('partner screens keep the plain bar', async () => {
    const setBarStyle = jest.spyOn(StatusBar, 'setBarStyle');
    const r = await render(
      <HeaderToneProvider tone="plain">
        <Screen header={<TopBar title="Jobs" />}>
          <Text>body</Text>
        </Screen>
      </HeaderToneProvider>,
    );
    expect(hostById(r, 'brand-bar')).toHaveLength(0);
    const title = r.root.findAll(
      n => (n.type as unknown) === 'Text' && n.children.join('') === 'Jobs',
    )[0];
    expect(flat(title.props.style).color).toBe(colors.ink);
    expect(setBarStyle).toHaveBeenLastCalledWith('dark-content', true);
  });

  it('the status bar follows the focused screen, also when going back', async () => {
    const setBarStyle = jest.spyOn(StatusBar, 'setBarStyle');
    const Stack = createNativeStackNavigator<any>();
    const Plain = ({ navigation }: any) => (
      <Screen>
        <PrimaryButton
          title="next"
          testID="next"
          onPress={() => navigation.navigate('Branded')}
        />
      </Screen>
    );
    const Branded = ({ navigation }: any) => (
      <Screen header={<TopBar title="T" onBack={() => navigation.goBack()} />}>
        <PrimaryButton
          title="back"
          testID="back"
          onPress={() => navigation.goBack()}
        />
      </Screen>
    );
    const r = await render(
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Plain" component={Plain} />
          <Stack.Screen name="Branded" component={Branded} />
        </Stack.Navigator>
      </NavigationContainer>,
    );
    expect(setBarStyle).toHaveBeenLastCalledWith('dark-content', true);
    await act(async () => {
      byId(r, 'next')
        .find(n => n.props.onPress)!
        .props.onPress();
    });
    expect(setBarStyle).toHaveBeenLastCalledWith('light-content', true);
    await act(async () => {
      byId(r, 'back')
        .find(n => n.props.onPress)!
        .props.onPress();
    });
    expect(setBarStyle).toHaveBeenLastCalledWith('dark-content', true);
  });
});

describe('bottom tab bar', () => {
  const tabs = {
    Home: { label: 'Home', icon: 'homeTab' as const },
    Bookings: { label: 'Bookings', icon: 'bookingsTab' as const },
    Help: { label: 'Help', icon: 'help' as const },
    Account: { label: 'Account', icon: 'account' as const },
  };
  const state = (index: number) =>
    ({
      index,
      routes: Object.keys(tabs).map(name => ({ key: `${name}-k`, name })),
    } as never);
  const navigation = () =>
    ({
      emit: jest.fn(() => ({ defaultPrevented: false })),
      navigate: jest.fn(),
    } as never as { emit: jest.Mock; navigate: jest.Mock });

  it('customer: brand bar with a pill on the active tab only', async () => {
    const nav = navigation();
    const el = (index: number) => (
      <BottomTabBar
        state={state(index)}
        navigation={nav as never}
        descriptors={{} as never}
        insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
        tabs={tabs}
      />
    );
    const r = await render(el(0));
    expect(flat(byId(r, 'tab-bar')[0].props.style).backgroundColor).toBe(
      barColors.background,
    );
    expect(hostById(r, 'tab-pill')).toHaveLength(1);
    const tabsNow = r.root.findAll(
      n => n.props.accessibilityRole === 'tab' && n.props.onPress,
    );
    expect(tabsNow.map(t => t.props.accessibilityState.selected)).toEqual([
      true,
      false,
      false,
      false,
    ]);

    await act(async () => {
      tabsNow[1].props.onPress();
    });
    expect(nav.navigate).toHaveBeenCalledWith('Bookings');

    await act(async () => {
      r.update(el(1));
    });
    const selected = r.root
      .findAll(n => n.props.accessibilityRole === 'tab' && n.props.onPress)
      .map(t => t.props.accessibilityState.selected);
    expect(selected).toEqual([false, true, false, false]);
    expect(hostById(r, 'tab-pill')).toHaveLength(1);
  });

  it('partner: a light bar', async () => {
    const r = await render(
      <BottomTabBar
        state={state(2)}
        navigation={navigation() as never}
        descriptors={{} as never}
        insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
        tabs={tabs}
        partner
      />,
    );
    expect(flat(byId(r, 'tab-bar')[0].props.style).backgroundColor).toBe(
      colors.surface,
    );
  });
});

describe('text fields', () => {
  it('shows a clear button only while focused with text, and it empties the field', async () => {
    const onChangeText = jest.fn();
    const el = (value: string) => (
      <TextField
        label="Area"
        value={value}
        onChangeText={onChangeText}
        placeholder="e.g. Sector 62"
        testID="area"
      />
    );
    const r = await render(el('Sector 62'));
    const input = () => byId(r, 'area').find(n => n.props.onFocus)!;
    expect(input().props.placeholder).toBe('e.g. Sector 62');
    expect(hostById(r, 'area-clear')).toHaveLength(0);

    await act(async () => {
      input().props.onFocus({});
    });
    const clear = byId(r, 'area-clear').find(n => n.props.onPress)!;
    expect(clear.props.accessibilityLabel).toBe(
      i18n.t('common.clearField', { field: 'Area' }),
    );
    await act(async () => {
      clear.props.onPress();
    });
    expect(onChangeText).toHaveBeenCalledWith('');

    // Empty: nothing to clear.
    await act(async () => {
      r.update(el(''));
    });
    expect(hostById(r, 'area-clear')).toHaveLength(0);

    // Blurred: no button.
    await act(async () => {
      r.update(el('x'));
      input().props.onBlur({});
    });
    expect(hostById(r, 'area-clear')).toHaveLength(0);
  });

  it('no clear button on multi-line, read-only or opted-out fields', async () => {
    const r = await render(
      <>
        <TextField value="a" onChangeText={() => {}} testID="m" multiline />
        <TextField
          value="a"
          onChangeText={() => {}}
          testID="ro"
          editable={false}
        />
        <TextField
          value="a"
          onChangeText={() => {}}
          testID="off"
          clearable={false}
        />
      </>,
    );
    for (const id of ['m', 'ro', 'off']) {
      await act(async () => {
        byId(r, id)
          .find(n => n.props.onFocus)!
          .props.onFocus({});
      });
      expect(hostById(r, `${id}-clear`)).toHaveLength(0);
    }
  });
});

describe('alignment styles', () => {
  it('OTP digits and the +91 prefix use the natural line height (no iOS squeeze)', async () => {
    const r = await render(
      <>
        <OtpField value="12" onChange={() => {}} />
        <PhoneField value="98765" onChange={() => {}} />
      </>,
    );
    const textNode = (s: string) =>
      r.root.findAll(
        n => (n.type as unknown) === 'Text' && n.children.join('') === s,
      )[0];
    const digit = flat(textNode('1').props.style);
    expect(digit.lineHeight).toBe(naturalLineHeight('Baloo2-Bold', 24));
    expect(digit.includeFontPadding).toBe(false);
    const prefix = flat(textNode('+91').props.style);
    expect(prefix.lineHeight).toBeGreaterThanOrEqual(
      naturalLineHeight(
        prefix.fontFamily as 'Hind-SemiBold',
        prefix.fontSize as number,
      ),
    );
    expect(prefix.includeFontPadding).toBe(false);
  });
});

describe('motion', () => {
  it('content fades in from a few points lower, once', async () => {
    const r = await render(
      <Reveal testID="rv">
        <Text>hi</Text>
      </Reveal>,
    );
    const host = hostById(r, 'rv')[0];
    const style = flat(host.props.style);
    expect(style.opacity).toBe(0);
    expect(style.transform).toEqual([{ translateY: 12 }]);
  });
});

describe('Home header', () => {
  it('has the address switcher but no account button (Account is a tab)', async () => {
    const Stack = createNativeStackNavigator<any>();
    const r = await render(
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Home" component={HomeScreen} />
        </Stack.Navigator>
      </NavigationContainer>,
    );
    expect(hostById(r, 'brand-bar')).toHaveLength(1);
    expect(
      r.root.findAll(
        n => n.props.accessibilityLabel === i18n.t('home.accountLabel'),
      ),
    ).toHaveLength(0);
  });
});
