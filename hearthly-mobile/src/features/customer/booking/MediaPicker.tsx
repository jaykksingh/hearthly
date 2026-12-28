import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Banner, Icon, SecondaryButton } from '@/shared/components';
import {
  MAX_PHOTOS,
  pickPhoto,
  voiceItem,
  type MediaItem,
} from '@/services/bookingMedia';
import { CameraDeniedError, openAppSettings } from '@/services/selfie';
import { MAX_VOICE_SECONDS, voiceRecorder } from '@/services/voiceRecorder';
import { formatCountdown } from '@/shared/format';
import { colors, radius } from '@/shared/theme';

/** Photos (max 5) and one voice note, kept on the device only (UI-only). */
export default function MediaPicker({
  media,
  onChange,
}: {
  media: MediaItem[];
  onChange: (m: MediaItem[]) => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // `media` is read after awaits, so keep the latest in a ref.
  const latest = useRef(media);
  latest.current = media;

  const photos = media.filter(m => m.kind === 'photo');
  const voice = media.find(m => m.kind === 'voice');

  useEffect(
    () => () => {
      if (timer.current) {
        clearInterval(timer.current);
      }
      voiceRecorder.cancel();
    },
    [],
  );

  const addPhoto = async (source: 'camera' | 'library') => {
    setProblem(null);
    setBusy(true);
    try {
      const item = await pickPhoto(source);
      if (item) {
        onChange([...latest.current, item]);
      }
    } catch (e) {
      setProblem(
        e instanceof CameraDeniedError
          ? t('booking.media.cameraDenied')
          : t('errors.generic'),
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = (m: MediaItem) => {
    onChange(latest.current.filter(x => x.id !== m.id));
  };

  const stopRecording = async () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    setRecording(false);
    setBusy(true);
    try {
      const clip = await voiceRecorder.stop();
      if (clip) {
        const item = voiceItem(clip);
        onChange([...latest.current.filter(m => m.kind !== 'voice'), item]);
      }
    } catch {
      setProblem(t('errors.generic'));
    } finally {
      setBusy(false);
    }
  };

  const startRecording = async () => {
    setProblem(null);
    try {
      await voiceRecorder.start();
      setSeconds(0);
      setRecording(true);
      timer.current = setInterval(() => {
        setSeconds(s => {
          if (s + 1 >= MAX_VOICE_SECONDS) {
            stopRecording();
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setProblem(t('booking.media.micDenied'));
    }
  };

  return (
    <View style={styles.wrap} testID="media-picker">
      <AppText variant="bodySSemibold">
        {t('booking.media.photos', { count: photos.length, max: MAX_PHOTOS })}
      </AppText>
      <View style={styles.row}>
        {photos.map(p => (
          <View key={p.id} style={styles.thumb}>
            {p.uri ? (
              <Image source={{ uri: p.uri }} style={styles.img} />
            ) : (
              <Icon name="photo" color={colors.textMuted} />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('booking.media.removePhoto')}
              onPress={() => remove(p)}
              style={styles.x}
              hitSlop={8}
            >
              <Icon name="close" size={14} color={colors.white} />
            </Pressable>
          </View>
        ))}
      </View>
      {photos.length < MAX_PHOTOS ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <SecondaryButton
              compact
              icon="photo"
              title={t('booking.media.camera')}
              disabled={busy || recording}
              onPress={() => addPhoto('camera')}
            />
          </View>
          <View style={styles.flex}>
            <SecondaryButton
              compact
              title={t('booking.media.library')}
              disabled={busy || recording}
              onPress={() => addPhoto('library')}
            />
          </View>
        </View>
      ) : null}

      <AppText variant="bodySSemibold">{t('booking.media.voice')}</AppText>
      {!voiceRecorder.available ? (
        <AppText variant="caption" color={colors.textMuted}>
          {t('booking.media.voiceSoon')}
        </AppText>
      ) : voice ? (
        <View style={styles.voice}>
          <Icon name="voice" color={colors.leafText} />
          <AppText variant="bodySSemibold" style={styles.flex}>
            {t('booking.media.voiceDone', {
              time: formatCountdown(voice.durationS ?? 0),
            })}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('booking.media.removeVoice')}
            onPress={() => remove(voice)}
            hitSlop={8}
          >
            <Icon name="trash" color={colors.roseText} />
          </Pressable>
        </View>
      ) : (
        <SecondaryButton
          compact
          icon="voice"
          title={
            recording
              ? t('booking.media.stop', { time: formatCountdown(seconds) })
              : t('booking.media.record')
          }
          disabled={busy}
          onPress={recording ? stopRecording : startRecording}
          testID="voice-record"
        />
      )}
      {problem ? (
        <Banner
          tone="danger"
          message={problem}
          action={
            problem === t('booking.media.cameraDenied') ? (
              <Pressable accessibilityRole="button" onPress={openAppSettings}>
                <AppText variant="bodySSemibold" color={colors.roseText}>
                  {t('booking.media.openSettings')}
                </AppText>
              </Pressable>
            ) : undefined
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flex: { flex: 1 },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    backgroundColor: colors.indigoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  img: { width: 64, height: 64, borderRadius: radius.sm },
  x: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.card,
    backgroundColor: colors.leafSoft,
  },
});
