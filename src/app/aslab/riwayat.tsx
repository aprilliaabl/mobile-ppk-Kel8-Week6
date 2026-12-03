import { useCallback, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../components/AuthShell';
import { EmptyState } from '../../components/EmptyState';
import { FilterTabs, type FilterTabOption } from '../../components/FilterTabs';
import { Ikon } from '../../components/Ikon';
import { ErrorState, LoadingState } from '../../components/StateView';
import { ActivityHistoryCard } from '../../features/activity-history/components/ActivityHistoryCard';
import { useActivityHistory } from '../../features/activity-history/hooks/useActivityHistory';
import type {
  ActivityPeriodFilter,
  ActivityScopeFilter,
  ActivityViewMode,
  LabActivityRecord,
} from '../../features/activity-history/types';

const OPSI_MODE: readonly FilterTabOption<ActivityViewMode>[] = [
  { value: 'kegiatan', label: 'Filter Kegiatan' },
  { value: 'riwayat', label: 'Riwayat Kegiatan' },
];

const OPSI_CAKUPAN_KEGIATAN: readonly FilterTabOption<ActivityPeriodFilter>[] = [
  { value: 'hari', label: 'Hari Ini' },
  { value: 'minggu', label: 'Minggu Ini' },
  { value: 'bulan', label: 'Bulan Ini' },
];

const OPSI_CAKUPAN_RIWAYAT: readonly FilterTabOption<ActivityScopeFilter>[] = [
  { value: 'hari', label: 'Hari Ini' },
  { value: 'minggu', label: 'Minggu Ini' },
  { value: 'bulan', label: 'Bulan Ini' },
  { value: 'semua_riwayat', label: 'Semua Riwayat' },
];

const keyExtractorRekaman = (item: LabActivityRecord): string => item.sesi.id;

/**
 * Layar Filter Periode Kegiatan (Hari / Minggu / Bulan) & Riwayat Kegiatan Laboratorium (FR-09).
 */
export default function AslabRiwayatKegiatanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string; periode?: string }>();

  const [mode, setMode] = useState<ActivityViewMode>(() =>
    params.mode === 'riwayat' ? 'riwayat' : 'kegiatan'
  );
  const [cakupan, setCakupan] = useState<ActivityScopeFilter>(() => {
    if (
      params.periode === 'hari' ||
      params.periode === 'minggu' ||
      params.periode === 'bulan'
    ) {
      return params.periode;
    }
    return params.mode === 'riwayat' ? 'semua_riwayat' : 'minggu';
  });
  const [labId, setLabId] = useState<string>('semua');
  const [kataKunci, setKataKunci] = useState<string>('');

  const {
    daftarKegiatan,
    ringkasan,
    daftarLab,
    infoRentang,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  } = useActivityHistory({
    mode,
    cakupan,
    laboratoriumId: labId,
    kataKunci,
  });

  const kembali = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/aslab/dashboard' as never);
    }
  }, [router]);

  const handleUbahMode = useCallback((modeBaru: ActivityViewMode) => {
    setMode(modeBaru);
    setCakupan((prev) =>
      modeBaru === 'kegiatan' && prev === 'semua_riwayat' ? 'minggu' : prev
    );
  }, []);

  const opsiLab = useMemo<FilterTabOption<string>[]>(
    () => [
      { value: 'semua', label: 'Semua Lab' },
      ...daftarLab.map((lab) => ({
        value: lab.id,
        label: lab.nama,
      })),
    ],
    [daftarLab]
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<LabActivityRecord>) => (
      <ActivityHistoryCard item={item} />
    ),
    []
  );

  const dataTampil = loading || error ? [] : daftarKegiatan;
  const subjudulPeriode = infoRentang
    ? `Rentang WIB: ${infoRentang.labelPeriode}`
    : 'Menampilkan log riwayat kegiatan laboratorium yang telah selesai';

  return (
    <FlatList
      data={dataTampil}
      keyExtractor={keyExtractorRekaman}
      renderItem={renderItem}
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 36,
        },
      ]}
      ItemSeparatorComponent={PemisahKartu}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void segarkan()}
          tintColor={PRAKTO.primary}
          colors={[PRAKTO.primary]}
        />
      }
      ListHeaderComponent={
        <View style={styles.headerBlock}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <Pressable
              onPress={kembali}
              accessibilityRole="button"
              accessibilityLabel="Kembali ke dashboard"
              style={styles.backBtn}
            >
              <Ikon nama="kembali" size={19} color={PRAKTO.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle} numberOfLines={1}>
                {mode === 'riwayat'
                  ? 'Riwayat Kegiatan Laboratorium'
                  : 'Filter Kegiatan Laboratorium'}
              </Text>
              <Text style={styles.pageSub} numberOfLines={1}>
                {subjudulPeriode}
              </Text>
            </View>
          </View>

          {/* Pemilih Mode: Filter Kegiatan vs Riwayat Selesai */}
          <FilterTabs
            options={OPSI_MODE}
            value={mode}
            onChange={handleUbahMode}
            variant="segmented"
            accessibilityLabel="Pilih mode kegiatan atau riwayat"
          />

          {/* Panel Filter Periode, Lokasi Lab, & Pencarian */}
          <View style={styles.filterPanel}>
            <Text style={styles.panelLabel}>RENTANG WAKTU (WIB)</Text>
            {mode === 'kegiatan' ? (
              <FilterTabs
                options={OPSI_CAKUPAN_KEGIATAN}
                value={cakupan === 'semua_riwayat' ? 'minggu' : cakupan}
                onChange={setCakupan}
                variant="segmented"
                accessibilityLabel="Filter periode hari minggu atau bulan"
              />
            ) : (
              <FilterTabs
                options={OPSI_CAKUPAN_RIWAYAT}
                value={cakupan}
                onChange={setCakupan}
                variant="pills"
                accessibilityLabel="Filter cakupan waktu riwayat"
              />
            )}

            {opsiLab.length > 1 && (
              <>
                <Text style={styles.panelLabel}>LOKASI LABORATORIUM</Text>
                <FilterTabs
                  options={opsiLab}
                  value={labId}
                  onChange={setLabId}
                  variant="pills"
                  accessibilityLabel="Filter berdasarkan ruang laboratorium"
                />
              </>
            )}

            <View style={styles.searchBox}>
              <Ikon nama="cari" size={16} color={PRAKTO.muted} />
              <TextInput
                value={kataKunci}
                onChangeText={setKataKunci}
                placeholder="Cari nama praktikum, kelas, atau gedung..."
                placeholderTextColor={PRAKTO.muted}
                style={styles.searchInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {kataKunci.length > 0 && (
                <Pressable
                  onPress={() => setKataKunci('')}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text style={styles.clearText}>Reset</Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* Ringkasan Statistik Kegiatan Terfilter */}
          <View style={styles.summaryStrip}>
            <View style={styles.summaryCell}>
              <Text style={styles.summaryNum}>
                {loading ? '—' : ringkasan.totalKegiatan}
              </Text>
              <Text style={styles.summaryLbl}>
                {mode === 'riwayat' ? 'Riwayat' : 'Kegiatan'}
              </Text>
            </View>

            {mode === 'kegiatan' ? (
              <>
                <View style={[styles.summaryCell, styles.summaryBorder]}>
                  <Text style={[styles.summaryNum, { color: PRAKTO.green }]}>
                    {loading ? '—' : ringkasan.jumlahBerlangsung}
                  </Text>
                  <Text style={styles.summaryLbl}>Berlangsung</Text>
                </View>
                <View style={[styles.summaryCell, styles.summaryBorder]}>
                  <Text style={[styles.summaryNum, { color: PRAKTO.amber }]}>
                    {loading ? '—' : ringkasan.jumlahTerjadwal}
                  </Text>
                  <Text style={styles.summaryLbl}>Terjadwal</Text>
                </View>
              </>
            ) : null}

            <View style={[styles.summaryCell, styles.summaryBorder]}>
              <Text style={styles.summaryNum}>
                {loading ? '—' : ringkasan.jumlahSelesai}
              </Text>
              <Text style={styles.summaryLbl}>Selesai</Text>
            </View>

            <View style={[styles.summaryCell, styles.summaryBorder]}>
              <Text style={[styles.summaryNum, { color: PRAKTO.primary }]}>
                {loading ? '—' : ringkasan.totalPesertaTerlibat}
              </Text>
              <Text style={styles.summaryLbl}>Total Peserta</Text>
            </View>
          </View>

          <View style={styles.listHeaderRow}>
            <Text style={styles.listTitle}>
              {mode === 'riwayat' ? 'Log Riwayat Pelaksanaan' : 'Daftar Kegiatan'}
            </Text>
            {!loading && !error && (
              <Text style={styles.listCount}>
                {daftarKegiatan.length} sesi ditemukan
              </Text>
            )}
          </View>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.stateBox}>
          {error ? (
            <ErrorState pesan={error} onCoba={muatUlang} />
          ) : loading ? (
            <LoadingState teks="Memuat data kegiatan laboratorium..." />
          ) : (
            <EmptyState
              ikon="riwayat"
              judul={
                mode === 'riwayat'
                  ? 'Belum ada riwayat kegiatan'
                  : 'Tidak ada kegiatan pada periode ini'
              }
              deskripsi={
                mode === 'riwayat'
                  ? 'Belum ada sesi praktikum yang selesai untuk filter yang dipilih. Coba pilih Semua Riwayat atau ubah filter laboratorium.'
                  : 'Tidak ditemukan kegiatan praktikum pada rentang waktu ini. Coba ganti ke Minggu Ini atau Bulan Ini.'
              }
            />
          )}
        </View>
      }
    />
  );
}

function PemisahKartu() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
  },
  content: {
    paddingHorizontal: 18,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    flexGrow: 1,
  },
  headerBlock: {
    gap: 13,
    marginBottom: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  filterPanel: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 9,
  },
  panelLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: PRAKTO.muted,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    paddingHorizontal: 12,
    minHeight: 44,
    marginTop: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: PRAKTO.text,
    paddingVertical: 8,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.primary,
  },
  summaryStrip: {
    flexDirection: 'row',
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    paddingVertical: 11,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryBorder: {
    borderLeftWidth: 1,
    borderLeftColor: PRAKTO.border,
  },
  summaryNum: {
    fontSize: 19,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  summaryLbl: {
    fontSize: 11,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  listTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  listCount: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  separator: {
    height: 10,
  },
  stateBox: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
});
