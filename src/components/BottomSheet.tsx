import React, { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from './AuthShell';
import { W } from '../constants/warna';

interface Props {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  theme?: 'dark' | 'light';
}

const native = Platform.OS !== 'web';

/** Panel yang naik dari bawah layar, dipakai untuk form dan konfirmasi. */
export function BottomSheet({ visible, onClose, title, children, theme = 'dark' }: Props) {
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);

  if (visible && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    if (visible) {
      Animated.timing(anim, { toValue: 1, duration: 240, useNativeDriver: native }).start();
    } else {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: native }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, anim]);

  if (!mounted) return null;

  const isLight = theme === 'light';

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.backdrop,
            isLight && { backgroundColor: 'rgba(20, 31, 26, 0.45)' },
            { opacity: anim },
          ]}
        >
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Tutup" />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            isLight && { backgroundColor: PRAKTO.card, borderColor: PRAKTO.border },
            {
              paddingBottom: insets.bottom + 20,
              transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }],
            },
          ]}
        >
          <View style={[styles.handle, isLight && { backgroundColor: '#D5DDD8' }]} />
          <Text style={[styles.title, isLight && { color: PRAKTO.text }]}>{title}</Text>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.65)' },
  sheet: { width: '100%', maxWidth: 480, backgroundColor: W.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, gap: 14, borderWidth: 1, borderColor: W.line },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: W.cardAlt, marginBottom: 6 },
  title: { fontSize: 20, fontWeight: '800', color: W.text },
});
