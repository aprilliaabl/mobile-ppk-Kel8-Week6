import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { StatusBadge } from '../../../components/StatusBadge';
import type { ActivityLifecycleStatus, LabActivityRecord } from '../types';

export interface ActivityHistoryCardProps {
  item: LabActivityRecord;
  compact?: boolean;
}

const KONFIG_SIKLUS: Record<
  ActivityLifecycleStatus,
  { label: string; bg: string; border: string; fg: string }
> = {
  berlangsung: {
    label: 'Sedang Berlangsung',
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
  selesai: {
    label: 'Selesai',
    bg: PRAKTO.track,
    border: PRAKTO.border,
    fg: PRAKTO.sub,
  },
};

function ActivityHistoryCardBase({ item, compact = false }: ActivityHistoryCardProps) {
  const {
    sesi,
    siklus,
    namaLokasi,
    detailLokasi,
    tanggalWib,
    jamRentangWib,
    infoPenyelesaianWib,
  } = item;

  const palet = KONFIG_SIKLUS[siklus];

  return (
    <View
      style={[
        styles.card,
        siklus === 'berlangsung' && styles.cardActive,
        compact && styles.cardCompact,
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.lifecyclePill,
            { backgroundColor: palet.bg, borderColor: palet.border },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: palet.fg }]} />
          <Text style={[styles.lifecycleText, { color: palet.fg }]}>
            {palet.label}
          </Text>
        </View>
        <StatusBadge status={sesi.status} />
      </View>

      <View style={styles.titleBlock}>
        <Text style={styles.namaSesi} numberOfLines={2}>
          {sesi.nama}
        </Text>
        <Text style={styles.metaKelas} numberOfLines={1}>
          Kelas {sesi.kelas} • {sesi.jumlahPeserta} peserta
        </Text>
      </View>

      <View style={styles.detailBox}>
        <View style={styles.detailRow}>
          <Ikon nama="lokasi" size={14} color={PRAKTO.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.detailMain} numberOfLines={1}>
              {namaLokasi}
            </Text>
            {!compact && !!detailLokasi && (
              <Text style={styles.detailSub} numberOfLines={1}>
                {detailLokasi}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.detailRow}>
          <Ikon nama="jadwal" size={14} color={PRAKTO.sub} />
          <View style={{ flex: 1 }}>
            <Text style={styles.detailMain} numberOfLines={1}>
              {tanggalWib} • {jamRentangWib}
            </Text>
            {!!infoPenyelesaianWib && (
              <Text style={styles.detailSub} numberOfLines={1}>
                {infoPenyelesaianWib}
              </Text>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

/** Kartu presentational satu kegiatan / riwayat kegiatan laboratorium untuk FlatList (FR-09). */
export const ActivityHistoryCard = memo(ActivityHistoryCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 10,
  },
  cardActive: {
    borderColor: PRAKTO.greenBorder,
    borderWidth: 1.5,
  },
  cardCompact: {
    padding: 13,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  lifecyclePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  lifecycleText: {
    fontSize: 11,
    fontWeight: '800',
  },
  titleBlock: {
    gap: 2,
  },
  namaSesi: {
    fontSize: 15.5,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.2,
  },
  metaKelas: {
    fontSize: 12.5,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  detailBox: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    padding: 10,
    gap: 7,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailMain: {
    fontSize: 12.5,
    fontWeight: '700',
    color: PRAKTO.text,
  },
  detailSub: {
    fontSize: 11.5,
    color: PRAKTO.sub,
    marginTop: 1,
  },
});
