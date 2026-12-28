import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  Banner,
  BottomSheet,
  IconButton,
  PrimaryButton,
} from '@/shared/components';
import { demoFlags } from '@/config/demo';
import { colors, radius, type } from '@/shared/theme';

/**
 * "Describe the job" sheet (CUS-HOME-02, CUS-HOME-06). Text works now; the
 * mic is a stub until voice notes land with booking.
 */
export default function DescribeSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  /** Receives the typed note. Sending it with a booking comes in M4. */
  onSave: (text: string) => void;
}) {
  const { t } = useTranslation();
  const online = !demoFlags.offline;
  const [text, setText] = useState('');
  const [micNote, setMicNote] = useState(false);

  const save = () => {
    onSave(text.trim());
    setText('');
    setMicNote(false);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('describe.title')}>
      <AppText variant="body" color={colors.textMuted}>
        {t('describe.hint')}
      </AppText>
      <View style={styles.row}>
        <TextInput
          testID="describe-input"
          accessibilityLabel={t('describe.title')}
          placeholder={t('describe.placeholder')}
          placeholderTextColor={colors.textMuted}
          multiline
          value={text}
          onChangeText={setText}
          style={styles.input}
        />
        <IconButton
          icon="voice"
          filled
          accessibilityLabel={t('describe.mic')}
          onPress={() => {
            // TODO(voice): record a voice note (react-native-audio-recorder)
            // and upload it with the booking in M4. Stub for now.
            setMicNote(true);
          }}
        />
      </View>
      {micNote ? <Banner tone="info" message={t('describe.micSoon')} /> : null}
      {!online ? (
        <Banner tone="neutral" message={t('describe.offlineReason')} />
      ) : null}
      <PrimaryButton
        sheet
        title={t('describe.send')}
        disabled={!online || !text.trim()}
        onPress={save}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  input: {
    flex: 1,
    minHeight: 96,
    maxHeight: 160,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: type.body.family,
    fontSize: type.body.size,
    lineHeight: 24,
    color: colors.ink,
  },
});
