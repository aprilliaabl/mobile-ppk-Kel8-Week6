import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StatusSesi } from '../constants/types';
import { PRAKTO } from './AuthShell';

export interface SessionStatusBadgeProps {
  status: StatusSesi;
  size?: 'sm' | 'md';
}

interface PaletStatusSesi {
  label: string;
  bg: string;
  fg: string;
  border: string;
}

const PALET_SESI: Record<StatusSesi, PaletStatusSesi> = {
  dibuka: {
    label: 'DIBUKA',
    bg: PRAKTO.emeraldSoft,
    fg: PRAKTO.primary,
    border: PRAKTO.greenBorder,
  },
  belum_dibuka: {
    label: 'MENDATANG',
    bg: PRAKTO.greenSoft,
    fg: PRAKTO.green,
    border: PRAKTO.greenBorder,
  },
  ditutup: {
    label: 'SELESAI',
    bg: PRAKTO.track,
    fg: PRAKTO.sub,
    border: PRAKTO.border,
  },
};

function SessionStatusBadgeBase({ status, size = 'sm' }: SessionStatusBadgeProps) {
  const palet = PALET_SESI[status];
  const isMedium = size === 'md';

  return (
    <View
      style={[
        styles.pill,
        isMedium && styles.pillMd,
        { backgroundColor: palet.bg, borderColor: palet.border },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: palet.fg }]} />
      <Text style={[styles.label, isMedium && styles.labelMd, { color: palet.fg }]}>
        {palet.label}
      </Text>
    </View>
  );
}

/** Badge status sesi praktikum bergaya editorial Prakto yang dipakai lintas layar Asprak. */
export const SessionStatusBadge = memo(SessionStatusBadgeBase);

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillMd: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.45,
  },
  labelMd: {
    fontSize: 11,
  },
});
