import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from './AuthShell';
import { Ikon, NamaIkon } from './Ikon';
import { W } from '../constants/warna';

interface Props {
  visible: boolean;
  onClose: () => void;
  ikon: NamaIkon;
  tone?: 'success' | 'danger' | 'info';
  title: string;
  message?: string;
  children?: React.ReactNode;
  actions: React.ReactNode;
  theme?: 'dark' | 'light';
}

const TONE_DARK = {
  success: { bg: W.greenSoft, fg: W.green },
  danger: { bg: W.redSoft, fg: W.red },
  info: { bg: W.blueSoft, fg: W.blue },
};

const TONE_LIGHT = {
  success: { bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary },
  danger: { bg: PRAKTO.redSoft, fg: PRAKTO.red },
  info: { bg: PRAKTO.primarySoft, fg: PRAKTO.primary },
};

/** Modal di tengah layar untuk konfirmasi atau umpan balik singkat. */
export function ConfirmModal({
  visible,
  onClose,
  ikon,
  tone = 'info',
  title,
  message,
  children,
  actions,
  theme = 'dark',
}: Props) {
  const isLight = theme === 'light';
  const pal = isLight ? TONE_LIGHT[tone] : TONE_DARK[tone];

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.backdrop, isLight && { backgroundColor: 'rgba(20, 31, 26, 0.45)' }]}>
        <View
          style={[
            styles.card,
            isLight && { backgroundColor: PRAKTO.card, borderColor: PRAKTO.border },
          ]}
        >
          <View style={[styles.ikon, { backgroundColor: pal.bg }]}>
            <Ikon nama={ikon} size={28} color={pal.fg} />
          </View>
          <Text style={[styles.title, isLight && { color: PRAKTO.text }]}>{title}</Text>
          {!!message && (
            <Text style={[styles.message, isLight && { color: PRAKTO.sub }]}>{message}</Text>
          )}
          {children}
          <View style={styles.actions}>{actions}</View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, backgroundColor: W.card, borderRadius: 24, padding: 22, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: W.line },
  ikon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { fontSize: 19, fontWeight: '800', color: W.text, textAlign: 'center' },
  message: { fontSize: 14, color: W.sub, textAlign: 'center', lineHeight: 20 },
  actions: { alignSelf: 'stretch', gap: 8, marginTop: 10 },
});
