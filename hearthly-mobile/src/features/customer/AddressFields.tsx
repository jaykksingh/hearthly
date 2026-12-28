import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  ChoiceChip,
  Icon,
  SegmentedControl,
  TextField,
} from '@/shared/components';
import {
  LocationDeniedError,
  getCurrentCoords,
  locationPermission,
  openLocationSettings,
  requestLocationPermission,
} from '@/services/location';
import { demoFlags } from '@/config/demo';
import { colors, naturalLineHeight, radius } from '@/shared/theme';
import { LocationPromptSheet, LocationSettingsSheet } from './LocationSheets';
import type { AddressKind, GateApproval, Society } from '@/types';
import type { AddressErrors, AddressForm } from './addressForm';
import { SOCIETIES } from './data';

const GATES: GateApproval[] = ['gate_app', 'call_me', 'guard_desk', 'no_gate'];

type Props = {
  form: AddressForm;
  setForm: React.Dispatch<React.SetStateAction<AddressForm>>;
  errors: AddressErrors;
  setErrors: (e: AddressErrors) => void;
  signup?: boolean;
  /** Society search (GET /societies) prefills society, area, city, pincode. */
  societySearch?: boolean;
  /** Free-text label field (Home, Parents...). */
  showLabel?: boolean;
};

/**
 * The address form of onboarding (C05), shared with saved addresses (C30):
 * flat or house, location, society, tower and flat, area, city, pincode and
 * gate approval.
 */
export default function AddressFields({
  form,
  setForm,
  errors,
  setErrors,
  signup,
  societySearch,
  showLabel,
}: Props) {
  const { t } = useTranslation();
  const [locState, setLocState] = useState<
    'idle' | 'locating' | 'ok' | 'denied' | 'unavailable'
  >('idle');
  /** The explainer before the system prompt, or the way to Settings. */
  const [sheet, setSheet] = useState<'prompt' | 'settings' | null>(null);

  const set = <K extends keyof AddressForm>(k: K, v: AddressForm[K]) =>
    setForm(f => ({ ...f, [k]: v }));

  const err = (k: keyof AddressErrors) =>
    errors[k] === 'pincode'
      ? t('customer.address.pincodeError')
      : errors[k]
      ? t('common.required')
      : null;

  /**
   * Reads the position. `justAsked`: the system prompt was just shown, so a
   * "no" means manual entry (a banner); a "no" from before means Settings.
   */
  const fetchLocation = async (justAsked: boolean) => {
    setLocState('locating');
    try {
      const c = await getCurrentCoords();
      setForm(f => ({ ...f, lat: c.lat, lng: c.lng }));
      setLocState('ok');
    } catch (e) {
      if (e instanceof LocationDeniedError) {
        if (justAsked) {
          setLocState('denied');
        } else {
          setLocState('idle');
          setSheet('settings');
        }
      } else {
        // Location services off, or no fix: say so; manual entry stays.
        setLocState('unavailable');
      }
    }
  };

  /**
   * CUS-AUTH-05: granted -> read the position; not decided -> explain first,
   * then the system prompt; refused for good -> the way to Settings.
   */
  const useLocation = async () => {
    if (locState === 'locating') {
      return;
    }
    if (demoFlags.locationDenied) {
      setSheet('settings');
      return;
    }
    const permission = await locationPermission();
    if (permission === 'granted') {
      return fetchLocation(false);
    }
    if (permission === 'blocked') {
      // iOS remembers the "no" only in the app; it may have been changed in
      // Settings since. One read answers at once either way.
      if (Platform.OS === 'ios') {
        return fetchLocation(false);
      }
      setSheet('settings');
      return;
    }
    setSheet('prompt');
  };

  const continueToPrompt = async () => {
    setSheet(null);
    if (Platform.OS === 'android') {
      const result = await requestLocationPermission();
      if (result === 'granted') {
        return fetchLocation(true);
      }
      // "Deny" or "Don't ask again" just now: type the address (the next tap
      // offers Settings if it is blocked).
      setLocState('denied');
      return;
    }
    // iOS shows its prompt when the position is first read.
    return fetchLocation(true);
  };

  return (
    <>
      <SegmentedControl<AddressKind>
        signup={signup}
        value={form.kind}
        onChange={k => {
          setForm(f => ({
            ...f,
            kind: k,
            gate: k === 'house' && f.gate === 'gate_app' ? 'no_gate' : f.gate,
          }));
          setErrors({});
        }}
        options={[
          { value: 'flat', label: t('customer.address.flat') },
          { value: 'house', label: t('customer.address.house') },
        ]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: locState === 'locating' }}
        disabled={locState === 'locating'}
        onPress={useLocation}
        style={styles.locate}
        testID="use-location"
      >
        {/* The spinner takes the icon's 20 x 20 slot, so nothing moves. */}
        <View style={styles.locIcon}>
          {locState === 'locating' ? (
            <ActivityIndicator size="small" color={colors.marigoldText} />
          ) : (
            <Icon
              name={locState === 'ok' ? 'success' : 'currentLocation'}
              size={20}
              color={locState === 'ok' ? colors.leafText : colors.marigoldText}
            />
          )}
        </View>
        <AppText variant="bodySemibold" style={[styles.flex, styles.locLabel]}>
          {locState === 'locating'
            ? t('customer.address.locating')
            : t('customer.address.useLocation')}
        </AppText>
        {locState === 'ok' ? (
          <AppText
            variant="small"
            color={colors.leafText}
            style={styles.locDone}
          >
            {t('customer.address.located')}
          </AppText>
        ) : null}
      </Pressable>
      {locState === 'denied' ? (
        <Banner tone="info" message={t('customer.address.denied')} />
      ) : locState === 'unavailable' ? (
        <Banner
          tone="info"
          message={t('customer.address.unavailable')}
          testID="location-unavailable"
        />
      ) : null}
      <LocationPromptSheet
        visible={sheet === 'prompt'}
        onContinue={continueToPrompt}
        onClose={() => setSheet(null)}
      />
      <LocationSettingsSheet
        visible={sheet === 'settings'}
        onOpenSettings={() => {
          setSheet(null);
          openLocationSettings();
        }}
        onClose={() => setSheet(null)}
      />

      {showLabel ? (
        <TextField
          dense
          label={t('customer.address.label')}
          placeholder={t('customer.address.placeholder.label')}
          optionalLabel={t('common.optional')}
          value={form.label}
          onChangeText={v => set('label', v)}
          autoCapitalize="words"
        />
      ) : null}

      {form.kind === 'flat' ? (
        <>
          <TextField
            dense
            label={t('customer.address.society')}
            placeholder={t('customer.address.placeholder.society')}
            helper={t('customer.address.societyHelper')}
            error={err('society')}
            value={form.society}
            onChangeText={v =>
              setForm(f => ({ ...f, society: v, societyId: null }))
            }
            autoCapitalize="words"
          />
          {societySearch ? (
            <SocietyResults
              query={form.society}
              selectedId={form.societyId ?? null}
              onPick={s =>
                setForm(f => ({
                  ...f,
                  society: s.name,
                  societyId: s.id,
                  area: s.area,
                  city: s.city,
                  pincode: s.pincode,
                }))
              }
            />
          ) : null}
          <View style={styles.pair}>
            <View style={styles.flex}>
              <TextField
                dense
                label={t('customer.address.tower')}
                placeholder={t('customer.address.placeholder.tower')}
                value={form.tower}
                onChangeText={v => set('tower', v)}
                autoCapitalize="characters"
              />
            </View>
            <View style={styles.flex}>
              <TextField
                dense
                label={t('customer.address.flatNo')}
                placeholder={t('customer.address.placeholder.flatNo')}
                error={err('flatNo')}
                value={form.flatNo}
                onChangeText={v => set('flatNo', v)}
                autoCapitalize="characters"
              />
            </View>
          </View>
        </>
      ) : (
        <>
          <TextField
            dense
            label={t('customer.address.houseNo')}
            placeholder={t('customer.address.placeholder.houseNo')}
            error={err('houseNo')}
            value={form.houseNo}
            onChangeText={v => set('houseNo', v)}
          />
          <TextField
            dense
            label={t('customer.address.street')}
            placeholder={t('customer.address.placeholder.street')}
            value={form.street}
            onChangeText={v => set('street', v)}
          />
        </>
      )}

      <TextField
        dense
        label={t('customer.address.area')}
        placeholder={t('customer.address.placeholder.area')}
        error={err('area')}
        value={form.area}
        onChangeText={v => set('area', v)}
        autoCapitalize="words"
      />
      <View style={styles.pair}>
        <View style={styles.flex}>
          <TextField
            dense
            label={t('customer.address.city')}
            placeholder={t('customer.address.placeholder.city')}
            error={err('city')}
            value={form.city}
            onChangeText={v => set('city', v)}
            autoCapitalize="words"
          />
        </View>
        <View style={styles.flex}>
          <TextField
            dense
            label={t('customer.address.pincode')}
            placeholder={t('customer.address.placeholder.pincode')}
            error={err('pincode')}
            value={form.pincode}
            onChangeText={v => set('pincode', v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
          />
        </View>
      </View>

      <View style={styles.gate}>
        <AppText variant="bodySSemibold">
          {t('customer.address.gateTitle')}
        </AppText>
        <View style={styles.chips}>
          {GATES.map(g => (
            <ChoiceChip
              key={g}
              label={t(`customer.address.${g}`)}
              selected={form.gate === g}
              onPress={() => set('gate', g)}
            />
          ))}
        </View>
      </View>
    </>
  );
}

/** Suggestions from the static society list under the society field. */
function SocietyResults({
  query,
  selectedId,
  onPick,
}: {
  query: string;
  selectedId: string | null;
  onPick: (s: Society) => void;
}) {
  const [picked, setPicked] = useState<Society | null>(null);
  const q = query.trim().toLowerCase();
  const list =
    q.length < 2 || selectedId || demoFlags.offline
      ? []
      : SOCIETIES.filter(s =>
          `${s.name} ${s.area} ${s.city}`.toLowerCase().includes(q),
        );

  if (selectedId) {
    return picked?.id === selectedId && picked.gate_rules ? (
      <Banner tone="info" message={picked.gate_rules} />
    ) : null;
  }
  if (list.length === 0) {
    return null;
  }
  return (
    <View style={styles.suggest} testID="society-results">
      {list.map(s => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          onPress={() => {
            setPicked(s);
            onPick(s);
          }}
          style={styles.suggestRow}
        >
          <AppText variant="bodySemibold">{s.name}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {`${s.area}, ${s.city} ${s.pincode}`}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 12 },
  locate: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  locIcon: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Natural line heights: the label and the icon share one centre line.
  locLabel: { lineHeight: naturalLineHeight('Hind-SemiBold', 16) },
  locDone: { lineHeight: naturalLineHeight('Hind-Regular', 13) },
  gate: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggest: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  suggestRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
