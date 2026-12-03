import { StyleSheet, Text, View } from 'react-native';
import type { LabActivityStatus } from '../features/lab-monitoring/types';
import { PRAKTO } from './AuthShell';

export interface LabStatusBadgeProps {
  status: LabActivityStatus;
  size?: 'sm' | 'md';
}

const KONFIG_STATUS: Record<
  LabActivityStatus,
  { label: string; bg: string; border: string; fg: string }
> = {
  aktif: {
    label: 'Sedang Digunakan',
    bg: PRAKTO.greenSoft,
    border: PRAKTO.greenBorder,
    fg: PRAKTO.green,
  },
  terjadwal: {
    label: 'Terjadwal',
    bg: PRAKTO.amberSoft,
    border: PRAKTO.amberBorder,
    fg: PRAKTO.amber,
  },
  tersedia: {
    label: 'Tersedia',
    bg: PRAKTO.track,
    border: PRAKTO.border,
    fg: PRAKTO.sub,
  },
};

/**
 * Lencana status operasional kegiatan laboratorium (Sedang Digunakan / Terjadwal / Tersedia).
 */
export function LabStatusBadge({ status, size = 'md' }: LabStatusBadgeProps) {
  const cfg = KONFIG_STATUS[status];
  const kecil = size === 'sm';

  return (
    <View
      accessibilityLabel={`Status laboratorium: ${cfg.label}`}
      style={[
        styles.badge,
        kecil && styles.badgeSm,
        { backgroundColor: cfg.bg, borderColor: cfg.border },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: cfg.fg }]} />
      <Text style={[styles.text, kecil && styles.textSm, { color: cfg.fg }]}>
        {cfg.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  textSm: {
    fontSize: 10.5,
  },
});
