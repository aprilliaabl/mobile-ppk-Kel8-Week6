import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { FilterTabs, type FilterTabOption } from '../../../components/FilterTabs';
import { Ikon } from '../../../components/Ikon';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { useActivityHistory } from '../hooks/useActivityHistory';
import type { ActivityPeriodFilter } from '../types';
import { ActivityHistoryCard } from './ActivityHistoryCard';

const OPSI_PERIODE: readonly FilterTabOption<ActivityPeriodFilter>[] = [
  { value: 'hari', label: 'Hari Ini' },
  { value: 'minggu', label: 'Minggu Ini' },
  { value: 'bulan', label: 'Bulan Ini' },
];

/**
 * Seksi filter kegiatan berdasarkan Hari / Minggu / Bulan pada Dashboard Aslab (FR-09),
 * lengkap dengan tombol menuju layar penuh Riwayat Kegiatan Laboratorium `/aslab/riwayat`.
 */
export function DashboardActivityFilterSection() {
  const router = useRouter();
  const [periode, setPeriode] = useState<ActivityPeriodFilter>('minggu');

  const {
    daftarKegiatan,
    ringkasan,
    infoRentang,
    loading,
    error,
    muatUlang,
  } = useActivityHistory({
    mode: 'kegiatan',
    cakupan: periode,
  });

  const cuplikan = daftarKegiatan.slice(0, 3);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Filter Kegiatan & Riwayat</Text>
          <Text style={styles.sub}>
            {infoRentang
              ? `Periode WIB: ${infoRentang.labelPeriode}`
              : 'Filter kegiatan laboratorium per periode'}
          </Text>
        </View>

        <Pressable
          onPress={() =>
            router.push(`/aslab/riwayat?mode=riwayat&periode=${periode}` as never)
          }
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.historyBtn,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ikon nama="riwayat" size={14} color={PRAKTO.primary} />
          <Text style={styles.historyBtnText}>Riwayat</Text>
        </Pressable>
      </View>

      {/* Filter Reusable Hari / Minggu / Bulan */}
      <FilterTabs
        options={OPSI_PERIODE}
        value={periode}
        onChange={setPeriode}
        variant="segmented"
        accessibilityLabel="Filter periode kegiatan laboratorium"
      />

      {/* Strip Metrik Periode */}
      <View style={styles.metricsStrip}>
        <View style={styles.metricCell}>
          <Text style={styles.metricVal}>
            {loading ? '—' : ringkasan.totalKegiatan}
          </Text>
          <Text style={styles.metricLbl}>Total</Text>
        </View>
        <View style={[styles.metricCell, styles.metricDivider]}>
          <Text style={[styles.metricVal, { color: PRAKTO.green }]}>
            {loading ? '—' : ringkasan.jumlahBerlangsung}
          </Text>
          <Text style={styles.metricLbl}>Berlangsung</Text>
        </View>
        <View style={[styles.metricCell, styles.metricDivider]}>
          <Text style={[styles.metricVal, { color: PRAKTO.amber }]}>
            {loading ? '—' : ringkasan.jumlahTerjadwal}
          </Text>
          <Text style={styles.metricLbl}>Terjadwal</Text>
        </View>
        <View style={[styles.metricCell, styles.metricDivider]}>
          <Text style={styles.metricVal}>
            {loading ? '—' : ringkasan.jumlahSelesai}
          </Text>
          <Text style={styles.metricLbl}>Selesai</Text>
        </View>
      </View>

      {/* Daftar Cuplikan Kegiatan */}
      {error ? (
        <View style={styles.stateBox}>
          <ErrorState pesan={error} onCoba={muatUlang} />
        </View>
      ) : loading ? (
        <View style={styles.stateBox}>
          <LoadingState teks="Memfilter kegiatan laboratorium..." />
        </View>
      ) : cuplikan.length === 0 ? (
        <View style={styles.stateBox}>
          <EmptyState
            ikon="riwayat"
            judul="Belum ada kegiatan pada periode ini"
            deskripsi="Coba ganti rentang filter ke Minggu Ini / Bulan Ini atau buka halaman Riwayat Kegiatan."
          />
        </View>
      ) : (
        <View style={styles.list}>
          {cuplikan.map((item) => (
            <ActivityHistoryCard key={item.sesi.id} item={item} compact />
          ))}

          <Pressable
            onPress={() =>
              router.push(`/aslab/riwayat?mode=kegiatan&periode=${periode}` as never)
            }
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.moreBtn,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={styles.moreBtnText}>
              Buka Semua Kegiatan & Riwayat ({ringkasan.totalKegiatan})
            </Text>
            <Ikon nama="panahKanan" size={14} color={PRAKTO.primary} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  sub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 2,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  historyBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  metricsStrip: {
    flexDirection: 'row',
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    paddingVertical: 11,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDivider: {
    borderLeftWidth: 1,
    borderLeftColor: PRAKTO.border,
  },
  metricVal: {
    fontSize: 18,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  metricLbl: {
    fontSize: 11,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  stateBox: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  list: {
    gap: 10,
  },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  moreBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
});
