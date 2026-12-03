import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { SessionStatusBadge } from '../../../components/SessionStatusBadge';
import {
  formatRentangJamWib,
  formatTanggalRingkasWib,
} from '../../lab-monitoring/utils/wibTime';
import type { AsprakClassSummary } from '../types';

export interface AsprakClassCardProps {
  item: AsprakClassSummary;
  aktifDifilter?: boolean;
  onPressKelas?: (item: AsprakClassSummary) => void;
  onPressSesiBerikutnya?: (sesiId: string) => void;
}

function AsprakClassCardBase({
  item,
  aktifDifilter = false,
  onPressKelas,
  onPressSesiBerikutnya,
}: AsprakClassCardProps) {
  const adaSesiDibuka = item.sesiDibukaCount > 0;

  const infoKelas = (
    <>
      <View style={styles.headerRow}>
        <View style={styles.kelasPill}>
          <Text style={styles.kelasPillText}>KELAS {item.kelas}</Text>
        </View>

        <View style={styles.studentChip}>
          <Ikon nama="grup" size={13} color={PRAKTO.primary} />
          <Text style={styles.studentChipText}>
            {item.jumlahPraktikanTerdaftar} praktikan
          </Text>
        </View>
      </View>

      <View style={styles.labBlock}>
        <Text style={styles.labName} numberOfLines={1}>
          {item.namaLab}
        </Text>
        <Text style={styles.labMeta} numberOfLines={1}>
          {item.kodeLab} • {item.gedungLab} • Radius {item.radiusMeter}m
        </Text>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricPill}>
          <Text style={styles.metricNum}>{item.totalSesi}</Text>
          <Text style={styles.metricLabel}>Total Sesi</Text>
        </View>
        <View style={[styles.metricPill, adaSesiDibuka && styles.metricPillLive]}>
          <Text style={[styles.metricNum, adaSesiDibuka && { color: PRAKTO.primary }]}>
            {item.sesiDibukaCount}
          </Text>
          <Text style={[styles.metricLabel, adaSesiDibuka && { color: PRAKTO.primary }]}>
            Dibuka
          </Text>
        </View>
        <View style={styles.metricPill}>
          <Text style={styles.metricNum}>{item.sesiMendatangCount}</Text>
          <Text style={styles.metricLabel}>Mendatang</Text>
        </View>
        <View style={styles.metricPill}>
          <Text style={styles.metricNum}>{item.sesiSelesaiCount}</Text>
          <Text style={styles.metricLabel}>Selesai</Text>
        </View>
      </View>
    </>
  );

  const sesiBerikutnya = item.sesiBerikutnya;
  const kontenSesiBerikutnya = sesiBerikutnya ? (
    <>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.nextTopRow}>
          <SessionStatusBadge status={sesiBerikutnya.status} />
          <Text style={styles.nextTime} numberOfLines={1}>
            {formatTanggalRingkasWib(sesiBerikutnya.waktuMulai)} •{' '}
            {formatRentangJamWib(
              sesiBerikutnya.waktuMulai,
              sesiBerikutnya.waktuSelesai
            )}
          </Text>
        </View>
        <Text style={styles.nextTitle} numberOfLines={1}>
          {sesiBerikutnya.nama}
        </Text>
      </View>
      {onPressSesiBerikutnya && (
        <Ikon nama="panah" size={16} color={PRAKTO.primary} />
      )}
    </>
  ) : null;

  return (
    <View
      style={[
        styles.card,
        adaSesiDibuka && styles.cardLive,
        aktifDifilter && styles.cardSelected,
      ]}
    >
      {onPressKelas ? (
        <Pressable
          onPress={() => onPressKelas(item)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cardBodyPressable, pressed && styles.pressed]}
        >
          {infoKelas}
        </Pressable>
      ) : (
        <View style={styles.cardBodyPressable}>{infoKelas}</View>
      )}

      {sesiBerikutnya ? (
        onPressSesiBerikutnya ? (
          <Pressable
            onPress={() => onPressSesiBerikutnya(sesiBerikutnya.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.nextSessionBox, pressed && styles.pressed]}
          >
            {kontenSesiBerikutnya}
          </Pressable>
        ) : (
          <View style={styles.nextSessionBox}>{kontenSesiBerikutnya}</View>
        )
      ) : (
        <View style={styles.noSessionBox}>
          <Text style={styles.noSessionText}>
            Belum ada sesi terjadwal untuk kelas ini.
          </Text>
        </View>
      )}
    </View>
  );
}

/** Kartu presentational ringkasan satu kelas tanggung jawab Asprak (FR-11). */
export const AsprakClassCard = memo(AsprakClassCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 11,
  },
  cardLive: {
    borderColor: PRAKTO.greenBorder,
  },
  cardSelected: {
    borderColor: PRAKTO.primary,
    borderWidth: 1.5,
  },
  cardBodyPressable: {
    gap: 11,
  },
  pressed: {
    opacity: 0.88,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kelasPill: {
    backgroundColor: PRAKTO.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kelasPillText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  studentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PRAKTO.emeraldSoft,
    borderColor: PRAKTO.greenBorder,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  studentChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: PRAKTO.primary,
  },
  labBlock: {
    gap: 2,
  },
  labName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.2,
  },
  labMeta: {
    fontSize: 12,
    color: PRAKTO.sub,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 7,
  },
  metricPill: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
    borderRadius: 11,
    paddingVertical: 7,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 1,
  },
  metricPillLive: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderColor: PRAKTO.greenBorder,
  },
  metricNum: {
    fontSize: 14.5,
    fontWeight: '800',
    color: PRAKTO.text,
    fontFamily: PRAKTO.mono,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  nextSessionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  nextTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  nextTime: {
    flex: 1,
    fontSize: 11,
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
  },
  nextTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: PRAKTO.text,
  },
  noSessionBox: {
    backgroundColor: PRAKTO.track,
    borderRadius: 11,
    paddingVertical: 9,
    paddingHorizontal: 11,
  },
  noSessionText: {
    fontSize: 12,
    color: PRAKTO.sub,
  },
});
