import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from './AuthShell';
import { Ikon, type NamaIkon } from './Ikon';

export type StatCardTone = 'default' | 'emerald' | 'green' | 'amber';

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon?: NamaIkon;
  tone?: StatCardTone;
  onPress?: () => void;
}

interface PaletTone {
  bg: string;
  border: string;
  label: string;
  value: string;
  sub: string;
  iconBg: string;
  iconColor: string;
}

const PALET_TONE: Record<StatCardTone, PaletTone> = {
  default: {
    bg: PRAKTO.card,
    border: PRAKTO.border,
    label: PRAKTO.muted,
    value: PRAKTO.text,
    sub: PRAKTO.sub,
    iconBg: PRAKTO.track,
    iconColor: PRAKTO.primary,
  },
  emerald: {
    bg: PRAKTO.emeraldSoft,
    border: PRAKTO.greenBorder,
    label: PRAKTO.primary,
    value: PRAKTO.primary,
    sub: PRAKTO.sub,
    iconBg: '#FFFFFF',
    iconColor: PRAKTO.primary,
  },
  green: {
    bg: PRAKTO.greenSoft,
    border: PRAKTO.greenBorder,
    label: PRAKTO.green,
    value: PRAKTO.green,
    sub: PRAKTO.sub,
    iconBg: '#FFFFFF',
    iconColor: PRAKTO.green,
  },
  amber: {
    bg: PRAKTO.amberSoft,
    border: PRAKTO.amberBorder,
    label: PRAKTO.amber,
    value: PRAKTO.amber,
    sub: PRAKTO.amber,
    iconBg: '#FFFFFF',
    iconColor: PRAKTO.amber,
  },
};

/**
 * Kartu ringkasan statistik presentational reusable untuk dashboard & monitoring.
 */
export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'default',
  onPress,
}: StatCardProps) {
  const palet = PALET_TONE[tone];

  const isi = (
    <>
      <View style={styles.topRow}>
        <Text style={[styles.label, { color: palet.label }]} numberOfLines={1}>
          {label.toUpperCase()}
        </Text>
        {icon && (
          <View style={[styles.iconWrap, { backgroundColor: palet.iconBg }]}>
            <Ikon nama={icon} size={15} color={palet.iconColor} />
          </View>
        )}
      </View>

      <Text style={[styles.value, { color: palet.value }]} numberOfLines={1}>
        {value}
      </Text>

      {!!subtitle && (
        <Text style={[styles.subtitle, { color: palet.sub }]} numberOfLines={2}>
          {subtitle}
        </Text>
      )}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: palet.bg, borderColor: palet.border },
          pressed && styles.pressed,
        ]}
      >
        {isi}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: palet.bg, borderColor: palet.border }]}>
      {isi}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    gap: 5,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
});
