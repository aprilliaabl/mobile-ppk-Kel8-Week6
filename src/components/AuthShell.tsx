import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon, type NamaIkon } from './Ikon';

/** Palet editorial "Prakto" untuk layar Splash & Autentikasi (warm alabaster + deep forest emerald). */
export const PRAKTO = {
  bg: '#F8FAF7',
  card: '#FFFFFF',
  track: '#EDF1EE',
  border: '#DCE3DE',
  borderFocus: '#144D37',
  primary: '#144D37',
  primaryDark: '#0F3D2B',
  primarySoft: 'rgba(20, 77, 55, 0.09)',
  text: '#141F1A',
  sub: '#5A6660',
  muted: '#87938D',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  redBorder: '#FECACA',
  green: '#15803D',
  greenSoft: '#F0FDF4',
  greenBorder: '#BBF7D0',
  amber: '#9A5B13',
  amberSoft: '#FEF5E7',
  amberBorder: '#F3D9B1',
  emeraldSoft: '#E7F4EC',
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

export const PRAKTO_LOGO = require('../../assets/images/prakto-logo.jpg');

interface AuthShellProps {
  mode: 'login' | 'register';
  judul: string;
  subjudul: string;
  children: ReactNode;
  footerText?: string;
}

/** Kerangka halaman Masuk / Daftar bertema Prakto (alabaster + emerald). */
export function AuthShell({
  mode,
  judul,
  subjudul,
  children,
  footerText = 'Kendala akses akun? Hubungi koordinator aslab di Gedung E FSM UNDIP Lt. 2.',
}: AuthShellProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: PRAKTO.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={styles.inner}>
          {/* Header Merek Prakto */}
          <View style={styles.brandRow}>
            <View style={styles.logoFrame}>
              <Image source={PRAKTO_LOGO} style={styles.logoImg} resizeMode="cover" />
            </View>
            <View>
              <Text style={styles.brandTitle}>Prakto</Text>
              <Text style={styles.brandSub}>Portal Praktikum</Text>
            </View>
          </View>

          {/* Headline Editorial */}
          <View style={styles.headingBlock}>
            <Text style={styles.judul}>{judul}</Text>
            <Text style={styles.sub}>{subjudul}</Text>
          </View>

          {/* Segmented Tab Masuk | Daftar */}
          <View style={styles.segmentTrack}>
            <Pressable
              onPress={() => {
                if (mode !== 'login') router.replace('/login' as never);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'login' }}
              style={[styles.segmentBtn, mode === 'login' && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, mode === 'login' && styles.segmentTextActive]}>
                Masuk
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (mode !== 'register') router.replace('/register' as never);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'register' }}
              style={[styles.segmentBtn, mode === 'register' && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, mode === 'register' && styles.segmentTextActive]}>
                Daftar
              </Text>
            </Pressable>
          </View>

          {/* Isi Form */}
          <View style={styles.formBody}>{children}</View>

          {/* Footer */}
          <Text style={styles.footer}>{footerText}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  error?: string;
  successMessage?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'words' | 'characters' | 'sentences';
  editable?: boolean;
  hint?: string;
  leadingIcon?: NamaIkon;
  rightLabel?: string;
  onRightLabelPress?: () => void;
}

export function FieldInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  successMessage,
  secure,
  keyboardType,
  autoCapitalize = 'none',
  editable = true,
  hint,
  leadingIcon,
  rightLabel,
  onRightLabelPress,
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [lihatSandi, setLihatSandi] = useState(false);

  const borderColor = error
    ? PRAKTO.red
    : successMessage
    ? PRAKTO.green
    : focused
    ? PRAKTO.borderFocus
    : PRAKTO.border;

  const iconColor = error
    ? PRAKTO.red
    : successMessage
    ? PRAKTO.green
    : focused
    ? PRAKTO.primary
    : PRAKTO.muted;

  return (
    <View style={styles.fieldWrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {!!rightLabel && onRightLabelPress && (
          <Pressable
            onPress={onRightLabelPress}
            disabled={!editable}
            accessibilityRole="button"
            hitSlop={6}
          >
            <Text style={styles.rightLink}>{rightLabel}</Text>
          </Pressable>
        )}
      </View>

      <View
        style={[
          styles.inputBox,
          { borderColor },
          !editable && styles.inputDisabled,
        ]}
      >
        {leadingIcon && (
          <View style={styles.leadingIcon}>
            <Ikon nama={leadingIcon} size={18} color={iconColor} />
          </View>
        )}

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={PRAKTO.muted}
          secureTextEntry={Boolean(secure && !lihatSandi)}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />

        {secure && (
          <Pressable
            onPress={() => setLihatSandi((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={lihatSandi ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            hitSlop={8}
            style={styles.eyeBtn}
          >
            <Ikon
              nama={lihatSandi ? 'mataTutup' : 'mata'}
              size={19}
              color={PRAKTO.sub}
            />
          </Pressable>
        )}
      </View>

      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : successMessage ? (
        <Text style={styles.success}>{successMessage}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function PilihanChip({
  label,
  aktif,
  onPress,
  disabled,
}: {
  label: string;
  aktif: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: aktif }}
      style={({ pressed }) => [
        styles.chip,
        aktif && styles.chipAktif,
        disabled && { opacity: 0.65 },
        pressed && !disabled && { opacity: 0.86 },
      ]}
    >
      <Text style={[styles.chipText, aktif && styles.chipTextAktif]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function AuthPrimaryButton({
  label,
  onPress,
  disabled,
  showArrow = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  showArrow?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.primaryBtn,
        disabled && styles.primaryBtnDisabled,
        pressed && !disabled && { opacity: 0.92, transform: [{ scale: 0.988 }] },
      ]}
    >
      <Text style={styles.primaryBtnText}>{label}</Text>
      {showArrow && <Ikon nama="panahKanan" size={18} color="#FFFFFF" />}
    </Pressable>
  );
}

export function KotakGalat({ pesan }: { pesan: string }) {
  return (
    <View style={styles.galat} accessibilityRole="alert">
      <Text style={styles.galatText}>{pesan}</Text>
    </View>
  );
}

export function KotakInfo({ pesan }: { pesan: string }) {
  return (
    <View style={styles.infoBox} accessibilityRole="summary">
      <Text style={styles.infoText}>{pesan}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 22 },
  inner: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    flexGrow: 1,
    gap: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  logoFrame: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    overflow: 'hidden',
    shadowColor: '#0F3D2B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  logoImg: { width: '100%', height: '100%' },
  brandTitle: { fontSize: 19, fontWeight: '800', color: PRAKTO.primary, letterSpacing: -0.3 },
  brandSub: { fontSize: 12.5, color: PRAKTO.sub, fontWeight: '500', marginTop: 1 },
  headingBlock: { gap: 6 },
  judul: {
    fontSize: 25,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.4,
  },
  sub: { fontSize: 14, color: PRAKTO.sub, lineHeight: 20 },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: PRAKTO.track,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: PRAKTO.card,
    shadowColor: '#0F3D2B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: { fontSize: 14, fontWeight: '600', color: PRAKTO.sub },
  segmentTextActive: { color: PRAKTO.text, fontWeight: '800' },
  formBody: { gap: 15 },
  footer: {
    marginTop: 'auto',
    paddingTop: 14,
    fontSize: 12,
    color: PRAKTO.sub,
    textAlign: 'center',
    lineHeight: 18,
  },
  fieldWrap: { gap: 6 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.text },
  rightLink: { fontSize: 13, fontWeight: '700', color: PRAKTO.primary },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRAKTO.card,
    borderWidth: 1.5,
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 14,
    gap: 10,
  },
  inputDisabled: { backgroundColor: '#F3F6F4', opacity: 0.75 },
  leadingIcon: { justifyContent: 'center', alignItems: 'center' },
  input: {
    flex: 1,
    fontSize: 15,
    color: PRAKTO.text,
    paddingVertical: 11,
  },
  eyeBtn: { paddingLeft: 4, justifyContent: 'center', alignItems: 'center' },
  error: { fontSize: 12, color: PRAKTO.red, fontWeight: '600' },
  success: { fontSize: 12, color: PRAKTO.green, fontWeight: '700' },
  hint: { fontSize: 12, color: PRAKTO.sub, lineHeight: 17 },
  chip: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: PRAKTO.card,
    borderWidth: 1.5,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAktif: {
    backgroundColor: PRAKTO.primary,
    borderColor: PRAKTO.primary,
  },
  chipText: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.text },
  chipTextAktif: { color: '#FFFFFF' },
  primaryBtn: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: PRAKTO.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 4,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnDisabled: {
    backgroundColor: '#90ABA0',
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryBtnText: { fontSize: 15.5, fontWeight: '800', color: '#FFFFFF' },
  galat: {
    backgroundColor: PRAKTO.redSoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
  },
  galatText: { color: '#B91C1C', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  infoBox: {
    backgroundColor: PRAKTO.greenSoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
  },
  infoText: { color: PRAKTO.primary, fontSize: 13, fontWeight: '600', lineHeight: 18 },
});
