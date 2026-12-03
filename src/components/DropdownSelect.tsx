import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { W } from '../constants/warna';

export interface DropdownOption {
  value: string;
  label: string;
  subtitle?: string;
}

export interface DropdownSelectProps {
  label: string;
  value: string;
  placeholder?: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  allowClear?: boolean;
  clearLabel?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  theme?: 'dark' | 'light';
}

const LIGHT = {
  bg: '#FFFFFF',
  card: '#FFFFFF',
  cardAlt: '#EDF1EE',
  border: '#DCE3DE',
  accent: '#144D37',
  accentSoft: 'rgba(20, 77, 55, 0.09)',
  text: '#141F1A',
  sub: '#5A6660',
  red: '#DC2626',
  amber: '#B45309',
};

/**
 * Dropdown inline cross-platform (Android EAS, iOS, Web) tanpa nested Modal
 * sehingga aman dipakai di dalam Modal (FormLaboratorium), BottomSheet (FormSesi/Distribusi), maupun halaman biasa.
 */
export function DropdownSelect({
  label,
  value,
  placeholder = 'Pilih opsi...',
  options,
  onChange,
  allowClear = false,
  clearLabel = 'Kosongkan pilihan',
  hint,
  error,
  disabled = false,
  theme = 'dark',
}: DropdownSelectProps) {
  const [terbuka, setTerbuka] = useState(false);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected ? selected.label : value || placeholder;
  const hasValue = Boolean(selected || value);

  const isLight = theme === 'light';
  const pal = isLight
    ? LIGHT
    : {
        bg: W.bg,
        card: W.card,
        cardAlt: W.cardAlt,
        border: W.cardAlt,
        accent: W.blue,
        accentSoft: W.blueSoft,
        text: W.text,
        sub: W.sub,
        red: W.red,
        amber: W.amber,
      };
  const menuBorder = isLight ? LIGHT.border : W.line;

  const pilih = (val: string) => {
    onChange(val);
    setTerbuka(false);
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: pal.text }]}>{label}</Text>

      <Pressable
        onPress={() => {
          if (!disabled) setTerbuka((prev) => !prev);
        }}
        disabled={disabled}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: pal.bg, borderColor: pal.border },
          terbuka && { borderColor: pal.accent },
          !!error && { borderColor: pal.red },
          disabled && styles.triggerDisabled,
          pressed && !disabled && { opacity: 0.85 },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.triggerText,
              { color: hasValue ? pal.text : pal.sub },
              !hasValue && { fontWeight: '500' },
            ]}
            numberOfLines={1}
          >
            {displayLabel}
          </Text>
          {!!selected?.subtitle && (
            <Text style={[styles.triggerSub, { color: pal.sub }]} numberOfLines={1}>
              {selected.subtitle}
            </Text>
          )}
        </View>
        <Text style={[styles.chevron, { color: pal.sub }]}>{terbuka ? '▲' : '▼'}</Text>
      </Pressable>

      {terbuka && !disabled && (
        <View style={[styles.menu, { backgroundColor: pal.card, borderColor: menuBorder }]}>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={styles.menuScroll}
          >
            {allowClear && !!value && (
              <Pressable
                onPress={() => pilih('')}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: pal.cardAlt },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={[styles.clearText, { color: pal.amber }]}>{clearLabel}</Text>
              </Pressable>
            )}

            {options.map((opt, idx) => {
              const aktif = opt.value === value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => pilih(opt.value)}
                  style={({ pressed }) => [
                    styles.option,
                    (idx > 0 || (allowClear && !!value)) && {
                      borderTopWidth: 1,
                      borderTopColor: menuBorder,
                    },
                    aktif && { backgroundColor: pal.accentSoft },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.optLabel,
                        { color: pal.text },
                        aktif && { color: pal.accent, fontWeight: '800' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {!!opt.subtitle && (
                      <Text style={[styles.optSub, { color: pal.sub }]}>{opt.subtitle}</Text>
                    )}
                  </View>
                  {aktif && <Text style={[styles.check, { color: pal.accent }]}>✓</Text>}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {!!error && <Text style={[styles.error, { color: pal.red }]}>{error}</Text>}
      {!!hint && !error && <Text style={[styles.hint, { color: pal.sub }]}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  triggerDisabled: { opacity: 0.6 },
  triggerText: { fontSize: 15, fontWeight: '600' },
  triggerSub: { fontSize: 11, marginTop: 2 },
  chevron: { fontSize: 11, fontWeight: '800' },
  menu: {
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  menuScroll: { maxHeight: 240 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  clearText: { fontSize: 13, fontWeight: '700' },
  optLabel: { fontSize: 14, fontWeight: '600' },
  optSub: { fontSize: 11, marginTop: 2 },
  check: { fontSize: 14, fontWeight: '800' },
  error: { fontSize: 12, fontWeight: '600' },
  hint: { fontSize: 12, lineHeight: 17 },
});
