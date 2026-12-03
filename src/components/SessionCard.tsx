import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Sesi } from '../constants/types';
import {
  formatRentangJamWib,
  formatTanggalRingkasWib,
} from '../features/lab-monitoring/utils/wibTime';
import { PRAKTO } from './AuthShell';
import { Ikon } from './Ikon';
import { SessionStatusBadge } from './SessionStatusBadge';

export interface SessionCardProps {
  sesi: Sesi;
  namaLokasi?: string;
  ringkasanKehadiran?: string;
  izinPendingCount?: number;
  tertundaSinkron?: boolean;
  selected?: boolean;
  onPress?: (sesi: Sesi) => void;
}

function SessionCardBase({
  sesi,
  namaLokasi,
  ringkasanKehadiran,
  izinPendingCount = 0,
  tertundaSinkron = false,
  selected = false,
  onPress,
}: SessionCardProps) {
  const lokasiTampil = namaLokasi?.trim() || sesi.ruang || 'Ruang belum ditentukan';
  const sedangDibuka = sesi.status === 'dibuka';

  const konten = (
    <View style={styles.rowOuter}>
      <View
        style={[
          styles.accentBar,
          {
            backgroundColor: sedangDibuka
              ? PRAKTO.primary
              : sesi.status === 'belum_dibuka'
                ? PRAKTO.green
                : PRAKTO.muted,
          },
        ]}
      />

      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={styles.badgeCluster}>
            <SessionStatusBadge status={sesi.status} />
            {izinPendingCount > 0 && (
              <View style={styles.izinBadge}>
                <Text style={styles.izinBadgeText}>{izinPendingCount} izin pending</Text>
              </View>
            )}
            {tertundaSinkron && (
              <View style={styles.syncBadge}>
                <Text style={styles.syncBadgeText}>Menyinkronkan…</Text>
              </View>
            )}
          </View>

          <Text style={styles.pesertaMono} numberOfLines={1}>
            {ringkasanKehadiran ?? `${sesi.jumlahPeserta} peserta`}
          </Text>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            {sesi.nama}
          </Text>
          <Text style={styles.kelasSub} numberOfLines={1}>
            Kelas {sesi.kelas} • {lokasiTampil}
          </Text>
        </View>

        <View style={styles.metaFooter}>
          <View style={styles.metaItem}>
            <Ikon nama="jam" size={14} color={sedangDibuka ? PRAKTO.primary : PRAKTO.sub} />
            <Text
              style={[styles.metaText, sedangDibuka && styles.metaTextLive]}
              numberOfLines={1}
            >
              {formatTanggalRingkasWib(sesi.waktuMulai)} •{' '}
              {formatRentangJamWib(sesi.waktuMulai, sesi.waktuSelesai)}
            </Text>
          </View>
          {onPress && <Ikon nama="panah" size={16} color={PRAKTO.muted} />}
        </View>
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={() => onPress(sesi)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          sedangDibuka && styles.cardLive,
          selected && styles.cardSelected,
          pressed && styles.cardPressed,
        ]}
      >
        {konten}
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.card,
        sedangDibuka && styles.cardLive,
        selected && styles.cardSelected,
      ]}
    >
      {konten}
    </View>
  );
}

/** Kartu presentational sesi praktikum Asprak yang konsisten dan bebas duplikasi. */
export const SessionCard = memo(SessionCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    overflow: 'hidden',
  },
  cardLive: {
    borderColor: PRAKTO.greenBorder,
  },
  cardSelected: {
    borderColor: PRAKTO.primary,
    borderWidth: 1.5,
    backgroundColor: PRAKTO.emeraldSoft,
  },
  cardPressed: {
    opacity: 0.88,
  },
  rowOuter: {
    flexDirection: 'row',
  },
  accentBar: {
    width: 4,
  },
  body: {
    flex: 1,
    padding: 14,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  izinBadge: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  izinBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: PRAKTO.amber,
  },
  syncBadge: {
    backgroundColor: PRAKTO.track,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  syncBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  pesertaMono: {
    fontSize: 11.5,
    fontFamily: PRAKTO.mono,
    color: PRAKTO.sub,
    fontWeight: '600',
  },
  titleBlock: {
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.2,
  },
  kelasSub: {
    fontSize: 12.5,
    color: PRAKTO.sub,
    fontWeight: '600',
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: PRAKTO.border,
    paddingTop: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  metaText: {
    fontSize: 12,
    color: PRAKTO.sub,
    flex: 1,
  },
  metaTextLive: {
    color: PRAKTO.primary,
    fontWeight: '700',
  },
});
