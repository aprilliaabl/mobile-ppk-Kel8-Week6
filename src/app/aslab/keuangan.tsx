import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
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
import { StatCard } from '../../components/StatCard';
import { VerifiedFineCard } from '../../features/financial-monitoring/components/VerifiedFineCard';
import { useVerifiedFines } from '../../features/financial-monitoring/hooks/useVerifiedFines';
import type {
  FinancialPeriodFilter,
  VerifiedFineItem,
} from '../../features/financial-monitoring/types';
import {
  formatMetodePembayaran,
  formatRupiah,
  formatRupiahRingkas,
} from '../../features/financial-monitoring/utils/financialUtils';

const OPSI_PERIODE_KEUANGAN: readonly FilterTabOption<FinancialPeriodFilter>[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'hari', label: 'Hari Ini' },
  { value: 'minggu', label: 'Minggu Ini' },
  { value: 'bulan', label: 'Bulan Ini' },
];

const keyExtractorTransaksi = (item: VerifiedFineItem): string => item.id;

/**
 * Layar Monitoring Keuangan Denda Praktikum untuk Aslab (FR-10).
 * Hanya menghitung dan menampilkan pembayaran denda berstatus terverifikasi (`LUNAS`).
 */
export default function AslabFinancialMonitoringScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [periode, setPeriode] = useState<FinancialPeriodFilter>('semua');
  const [metode, setMetode] = useState<string>('semua');
  const [kataKunci, setKataKunci] = useState<string>('');

  const {
    riwayat,
    ringkasan,
    grupBulanan,
    opsiMetodeTersedia,
    labelPeriodeAktif,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  } = useVerifiedFines({
    periode,
    metode,
    kataKunci,
  });

  const kembali = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/aslab/dashboard' as never);
    }
  }, [router]);

  const opsiFilterMetode = useMemo<FilterTabOption<string>[]>(
    () => [
      { value: 'semua', label: 'Semua Kanal' },
      ...opsiMetodeTersedia.map((kode) => ({
        value: kode,
        label: formatMetodePembayaran(kode),
      })),
    ],
    [opsiMetodeTersedia]
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<VerifiedFineItem>) => (
      <VerifiedFineCard item={item} />
    ),
    []
  );

  const dataTampil = loading || error ? [] : riwayat;
  const sedangDifilter =
    periode !== 'semua' || metode !== 'semua' || kataKunci.trim().length > 0;

  return (
    <FlatList
      data={dataTampil}
      keyExtractor={keyExtractorTransaksi}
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
                Monitoring Keuangan Denda
              </Text>
              <Text style={styles.pageSub} numberOfLines={1}>
                Khusus pembayaran terverifikasi Midtrans • Zona WIB
              </Text>
            </View>
          </View>

          {/* Hero Ringkasan Penerimaan Terverifikasi */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadge}>
                <Ikon nama="perisai" size={13} color="#FFFFFF" />
                <Text style={styles.heroBadgeText}>PEMBAYARAN TERVERIFIKASI</Text>
              </View>
              <Text style={styles.heroMono}>
                {loading ? 'Memuat...' : `${ringkasan.jumlahTransaksiTerfilter} lunas`}
              </Text>
            </View>

            <Text style={styles.heroAmount}>
              {loading ? 'Memuat...' : formatRupiah(ringkasan.totalNominalTerfilter)}
            </Text>

            <Text style={styles.heroSub}>
              {loading
                ? 'Menghitung total denda dari transaksi lunas...'
                : `${labelPeriodeAktif} • Rata-rata ${formatRupiah(
                    ringkasan.rataRataNominalTerfilter
                  )} / transaksi`}
            </Text>
          </View>

          {/* Kartu Statistik Periode WIB */}
          <View style={styles.statsRow}>
            <StatCard
              label="Bulan Ini (WIB)"
              value={
                loading ? '—' : formatRupiahRingkas(ringkasan.nominalBulanIniWib)
              }
              subtitle={
                loading
                  ? 'Memeriksa...'
                  : `Minggu ini: ${formatRupiahRingkas(ringkasan.nominalMingguIniWib)}`
              }
              icon="pembayaran"
              tone={ringkasan.nominalBulanIniWib > 0 ? 'green' : 'default'}
            />

            <StatCard
              label="Total Keseluruhan"
              value={
                loading
                  ? '—'
                  : formatRupiahRingkas(ringkasan.totalNominalKeseluruhan)
              }
              subtitle={
                loading
                  ? 'Memeriksa...'
                  : `${ringkasan.jumlahTransaksiKeseluruhan} denda terverifikasi`
              }
              icon="perisai"
              tone="emerald"
            />
          </View>

          {/* Panel Filter Periode, Metode, & Pencarian */}
          <View style={styles.filterPanel}>
            <Text style={styles.panelLabel}>PERIODE VERIFIKASI (WIB)</Text>
            <FilterTabs
              options={OPSI_PERIODE_KEUANGAN}
              value={periode}
              onChange={setPeriode}
              variant="segmented"
              accessibilityLabel="Filter periode pembayaran terverifikasi"
            />

            {opsiFilterMetode.length > 2 && (
              <>
                <Text style={styles.panelLabel}>KANAL PEMBAYARAN</Text>
                <FilterTabs
                  options={opsiFilterMetode}
                  value={metode}
                  onChange={setMetode}
                  variant="pills"
                  accessibilityLabel="Filter kanal pembayaran Midtrans"
                />
              </>
            )}

            <View style={styles.searchBox}>
              <Ikon nama="cari" size={16} color={PRAKTO.muted} />
              <TextInput
                value={kataKunci}
                onChangeText={setKataKunci}
                placeholder="Cari praktikan, sesi, kelas, atau Order ID..."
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

          {/* Rekapitulasi Bulanan (saat menampilkan Semua Periode) */}
          {!loading && !error && periode === 'semua' && grupBulanan.length > 0 && (
            <View style={styles.monthlyCard}>
              <Text style={styles.monthlyTitle}>Rekapitulasi per Bulan</Text>
              {grupBulanan.slice(0, 4).map((grup, index) => (
                <View
                  key={grup.kunciBulan}
                  style={[
                    styles.monthlyRow,
                    index > 0 && styles.monthlyRowDivider,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.monthlyLabel}>{grup.labelBulan}</Text>
                    <Text style={styles.monthlyCount}>
                      {grup.jumlahTransaksi} transaksi terverifikasi
                    </Text>
                  </View>
                  <Text style={styles.monthlyAmount}>
                    {formatRupiah(grup.totalNominal)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Header Daftar Riwayat */}
          <View style={styles.listHeaderRow}>
            <Text style={styles.listTitle}>Riwayat Pembayaran Terverifikasi</Text>
            {!loading && !error && (
              <Text style={styles.listCount}>{riwayat.length} transaksi</Text>
            )}
          </View>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.stateBox}>
          {error ? (
            <ErrorState pesan={error} onCoba={muatUlang} />
          ) : loading ? (
            <LoadingState teks="Memuat ringkasan dan riwayat keuangan terverifikasi..." />
          ) : (
            <EmptyState
              ikon="pembayaran"
              judul={
                sedangDifilter
                  ? 'Tidak ada transaksi yang sesuai filter'
                  : 'Belum ada pembayaran denda terverifikasi'
              }
              deskripsi={
                sedangDifilter
                  ? 'Ubah rentang periode, kanal pembayaran, atau kata kunci untuk melihat transaksi lunas lainnya.'
                  : 'Tagihan yang masih berstatus belum dibayar, pending, gagal, atau dibebaskan tidak dimasukkan ke laporan ini.'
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
    gap: 14,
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
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 22,
    padding: 18,
    gap: 6,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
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
    fontSize: 12,
    fontFamily: PRAKTO.mono,
    fontWeight: '600',
  },
  heroAmount: {
    fontSize: 28,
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
  monthlyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 8,
  },
  monthlyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: PRAKTO.text,
    marginBottom: 2,
  },
  monthlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  monthlyRowDivider: {
    borderTopWidth: 1,
    borderTopColor: PRAKTO.border,
    paddingTop: 10,
  },
  monthlyLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: PRAKTO.text,
  },
  monthlyCount: {
    fontSize: 11.5,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  monthlyAmount: {
    fontSize: 14.5,
    fontWeight: '800',
    color: PRAKTO.primary,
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
