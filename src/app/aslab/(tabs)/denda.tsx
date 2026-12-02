import { useCallback, useMemo, useState } from 'react';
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
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { FilterTabs, type FilterTabOption } from '../../../components/FilterTabs';
import { Ikon } from '../../../components/Ikon';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { StatCard } from '../../../components/StatCard';
import { MAX_W } from '../../../constants/warna';
import { FineRecordDetailCard } from '../../../features/financial-monitoring/components/FineRecordDetailCard';
import { useFineRecords } from '../../../features/financial-monitoring/hooks/useFineRecords';
import type {
  FinancialPeriodFilter,
  FineRecordDetailItem,
  FineStatusFilter,
} from '../../../features/financial-monitoring/types';
import {
  formatRupiah,
  formatRupiahRingkas,
} from '../../../features/financial-monitoring/utils/financialUtils';

const OPSI_PERIODE: readonly FilterTabOption<FinancialPeriodFilter>[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'hari', label: 'Hari Ini' },
  { value: 'minggu', label: 'Minggu Ini' },
  { value: 'bulan', label: 'Bulan Ini' },
];

const keyExtractorCatatan = (item: FineRecordDetailItem): string => item.id;

/**
 * Panel Catatan Denda & Ringkasan Keuangan pada tab Kelola Aslab (setara dengan Laboratorium & Anggota/CSV).
 * - Ringkasan keuangan HANYA menghitung pembayaran berstatus LUNAS terverifikasi (aturan FR-10).
 * - Daftar catatan menampilkan siapa yang terkena denda, pada sesi/jadwal apa, dan di laboratorium mana.
 */
export function CatatanDendaPanel({ embedded = false }: { embedded?: boolean }) {
  const insets = useSafeAreaInsets();

  const [statusFilter, setStatusFilter] = useState<FineStatusFilter>('semua');
  const [labFilter, setLabFilter] = useState<string>('semua');
  const [periodeFilter, setPeriodeFilter] = useState<FinancialPeriodFilter>('semua');
  const [kataKunci, setKataKunci] = useState<string>('');

  const {
    daftarCatatan,
    ringkasanKeuanganLunas,
    jumlahPerStatus,
    daftarLab,
    labelPeriodeAktif,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  } = useFineRecords({
    status: statusFilter,
    laboratoriumId: labFilter,
    periode: periodeFilter,
    kataKunci,
  });

  const opsiStatus = useMemo<FilterTabOption<FineStatusFilter>[]>(() => {
    const dasar: FilterTabOption<FineStatusFilter>[] = [
      { value: 'semua', label: 'Semua', badge: loading ? undefined : jumlahPerStatus.semua },
      { value: 'LUNAS', label: 'Lunas', badge: loading ? undefined : jumlahPerStatus.LUNAS },
      {
        value: 'BELUM_DIBAYAR',
        label: 'Belum Dibayar',
        badge: loading ? undefined : jumlahPerStatus.BELUM_DIBAYAR,
      },
      { value: 'PENDING', label: 'Pending', badge: loading ? undefined : jumlahPerStatus.PENDING },
      {
        value: 'DIBEBASKAN',
        label: 'Dibebaskan',
        badge: loading ? undefined : jumlahPerStatus.DIBEBASKAN,
      },
    ];
    if (jumlahPerStatus.FAILED > 0 || statusFilter === 'FAILED') {
      dasar.push({
        value: 'FAILED',
        label: 'Gagal',
        badge: loading ? undefined : jumlahPerStatus.FAILED,
      });
    }
    return dasar;
  }, [jumlahPerStatus, loading, statusFilter]);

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
    ({ item }: ListRenderItemInfo<FineRecordDetailItem>) => (
      <FineRecordDetailCard item={item} />
    ),
    []
  );

  const dataTampil = loading || error ? [] : daftarCatatan;
  const sedangDifilter =
    statusFilter !== 'semua' ||
    labFilter !== 'semua' ||
    periodeFilter !== 'semua' ||
    kataKunci.trim().length > 0;
  const totalBelumLunas =
    jumlahPerStatus.BELUM_DIBAYAR + jumlahPerStatus.PENDING + jumlahPerStatus.FAILED;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: embedded ? 8 : insets.top + 16 },
      ]}
    >
      <FlatList
        data={dataTampil}
        keyExtractor={keyExtractorCatatan}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 114 },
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
            {/* Hero Ringkasan Keuangan Terverifikasi (MURNI HANYA LUNAS — FR-10) */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <View style={styles.heroBadge}>
                  <Ikon nama="perisai" size={13} color="#FFFFFF" />
                  <Text style={styles.heroBadgeText}>
                    KEUANGAN TERVERIFIKASI
                  </Text>
                </View>
                <Text style={styles.heroMono}>
                  {loading
                    ? 'Memuat...'
                    : `${ringkasanKeuanganLunas.jumlahTransaksiTerfilter} pembayaran lunas`}
                </Text>
              </View>

              <Text style={styles.heroAmount}>
                {loading
                  ? 'Memuat...'
                  : formatRupiah(ringkasanKeuanganLunas.totalNominalTerfilter)}
              </Text>

              <Text style={styles.heroSub}>
                {loading
                  ? 'Menyinkronkan pembayaran lunas dan catatan denda...'
                  : `${labelPeriodeAktif} • Hanya menghitung pembayaran berstatus LUNAS`}
              </Text>
            </View>

            {/* Statistik Penerimaan Bulan Ini vs Total Catatan Denda */}
            <View style={styles.statsRow}>
              <StatCard
                label="Lunas Bulan Ini"
                value={
                  loading
                    ? '—'
                    : formatRupiahRingkas(
                        ringkasanKeuanganLunas.nominalBulanIniWib
                      )
                }
                subtitle={
                  loading
                    ? 'Memeriksa...'
                    : `Hari ini: ${formatRupiahRingkas(
                        ringkasanKeuanganLunas.nominalHariIniWib
                      )}`
                }
                icon="pembayaran"
                tone={
                  ringkasanKeuanganLunas.nominalBulanIniWib > 0
                    ? 'green'
                    : 'default'
                }
              />

              <StatCard
                label="Catatan Denda"
                value={loading ? '—' : jumlahPerStatus.semua}
                subtitle={
                  loading
                    ? 'Memeriksa...'
                    : `${jumlahPerStatus.LUNAS} lunas • ${totalBelumLunas} belum lunas`
                }
                icon="kartu"
                tone="emerald"
              />
            </View>

            {/* Panel Filter Status, Laboratorium, Periode, & Pencarian */}
            <View style={styles.filterCard}>
              <Text style={styles.filterLabel}>STATUS DENDA</Text>
              <FilterTabs
                options={opsiStatus}
                value={statusFilter}
                onChange={setStatusFilter}
                variant="pills"
                accessibilityLabel="Filter status denda"
              />

              {opsiLab.length > 1 && (
                <>
                  <Text style={styles.filterLabel}>LABORATORIUM</Text>
                  <FilterTabs
                    options={opsiLab}
                    value={labFilter}
                    onChange={setLabFilter}
                    variant="pills"
                    accessibilityLabel="Filter ruang laboratorium denda"
                  />
                </>
              )}

              <Text style={styles.filterLabel}>PERIODE WAKTU (WIB)</Text>
              <FilterTabs
                options={OPSI_PERIODE}
                value={periodeFilter}
                onChange={setPeriodeFilter}
                variant="segmented"
                accessibilityLabel="Filter periode catatan denda"
              />

              <View style={styles.searchBox}>
                <Ikon nama="cari" size={16} color={PRAKTO.muted} />
                <TextInput
                  value={kataKunci}
                  onChangeText={setKataKunci}
                  placeholder="Cari praktikan, NIM, sesi, kelas, atau lab..."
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
                    <Text style={styles.clearBtn}>Reset</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Header Daftar Catatan Denda */}
            <View style={styles.listHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>Daftar Catatan Denda</Text>
                <Text style={styles.listSub}>
                  Rincian praktikan, sesi praktikum, dan laboratorium terkait
                </Text>
              </View>
              {!loading && !error && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {daftarCatatan.length} Catatan
                  </Text>
                </View>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.stateBox}>
            {error ? (
              <ErrorState pesan={error} onCoba={muatUlang} />
            ) : loading ? (
              <LoadingState teks="Memuat catatan denda dan lokasi laboratorium..." />
            ) : (
              <EmptyState
                ikon="pembayaran"
                judul={
                  sedangDifilter
                    ? 'Tidak ada catatan denda sesuai filter'
                    : 'Belum ada catatan denda praktikum'
                }
                deskripsi={
                  sedangDifilter
                    ? 'Coba ubah pilihan status, ruang laboratorium, periode waktu, atau kata kunci pencarian.'
                    : 'Catatan praktikan yang terkena denda keterlambatan beserta laboratorium dan status pembayarannya akan muncul di sini.'
                }
              />
            )}
          </View>
        }
      />
    </View>
  );
}

function PemisahKartu() {
  return <View style={styles.separator} />;
}

export default function KelolaCatatanDendaScreen() {
  return <CatatanDendaPanel />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
  },
  listContent: {
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    flexGrow: 1,
  },
  headerBlock: {
    gap: 13,
    marginBottom: 10,
  },
  separator: {
    height: 10,
  },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 22,
    padding: 18,
    gap: 6,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroMono: {
    color: '#D1FAE5',
    fontSize: 11.5,
    fontFamily: PRAKTO.mono,
    fontWeight: '600',
  },
  heroAmount: {
    fontSize: 27,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  heroSub: {
    fontSize: 12.5,
    color: '#D1FAE5',
    lineHeight: 18,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 9,
  },
  filterLabel: {
    fontSize: 10,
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
  clearBtn: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.primary,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  listTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  listSub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  countBadge: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  stateBox: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
});
