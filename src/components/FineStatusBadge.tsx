import { StyleSheet, Text, View } from 'react-native';
import type { StatusTagihanDenda } from '../constants/types';
import { PRAKTO } from './AuthShell';

export interface FineStatusBadgeProps {
  status: StatusTagihanDenda;
}

const KONFIG_STATUS_DENDA: Record<
  StatusTagihanDenda,
  { label: string; bg: string; border: string; fg: string }
> = {
  LUNAS: {
    label: 'Lunas',
    bg: PRAKTO.greenSoft,
    border: PRAKTO.greenBorder,
    fg: PRAKTO.green,
  },
  BELUM_DIBAYAR: {
    label: 'Belum Dibayar',
    bg: PRAKTO.redSoft,
    border: PRAKTO.redBorder,
    fg: PRAKTO.red,
  },
  PENDING: {
    label: 'Pending',
    bg: PRAKTO.amberSoft,
    border: PRAKTO.amberBorder,
    fg: PRAKTO.amber,
  },
  DIBEBASKAN: {
    label: 'Dibebaskan',
    bg: PRAKTO.track,
    border: PRAKTO.border,
    fg: PRAKTO.sub,
  },
  FAILED: {
    label: 'Gagal',
    bg: PRAKTO.redSoft,
    border: PRAKTO.redBorder,
    fg: PRAKTO.red,
  },
};

/** Lencana status catatan tagihan denda praktikum yang reusable. */
export function FineStatusBadge({ status }: FineStatusBadgeProps) {
  const palet = KONFIG_STATUS_DENDA[status];

  return (
    <View
      accessibilityLabel={`Status denda: ${palet.label}`}
      style={[
        styles.badge,
        { backgroundColor: palet.bg, borderColor: palet.border },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: palet.fg }]} />
      <Text style={[styles.label, { color: palet.fg }]}>{palet.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 999,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
