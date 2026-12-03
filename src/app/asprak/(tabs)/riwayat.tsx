import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { ConfirmActionModal } from '../../../components/ConfirmActionModal';
import { EmptyState } from '../../../components/EmptyState';
import { FilterTabs, type FilterTabOption } from '../../../components/FilterTabs';
import { Ikon } from '../../../components/Ikon';
import { SessionStatusBadge } from '../../../components/SessionStatusBadge';
import { StatCard } from '../../../components/StatCard';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { SyncStatusBanner } from '../../../components/SyncStatusBanner';
import {
  formatRentangJamWib,
  formatTanggalRingkasWib,
} from '../../../features/lab-monitoring/utils/wibTime';
import { AttendanceListItem } from '../../../features/practical-session/components/AttendanceListItem';
import { AttendanceStatusSelector } from '../../../features/practical-session/components/AttendanceStatusSelector';
import { useAsprakClasses } from '../../../features/practical-session/hooks/useAsprakClasses';
import { useAttendance } from '../../../features/practical-session/hooks/useAttendance';
import { useNetworkSyncState } from '../../../features/practical-session/hooks/useNetworkSyncState';
import type {
  SessionAttendanceRow,
  TargetStatusPresensiAsprak,
} from '../../../features/practical-session/types';
import {
  filterBarisPresensi,
  type FilterKehadiranSesi,
} from '../../../features/practical-session/utils/attendanceUtils';

/** Halaman Rekap & Pengelolaan Presensi Per Sesi untuk Asprak (FR-11 & FR-12). */
export default function AsprakRiwayat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    daftarSesi,
    meta,
    loading: sesiLoading,
    error: sesiError,
    belumAdaPenugasan,
    muatUlang: muatUlangSesi,
  } = useAsprakClasses();

  const [selectedId, setSelectedId] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<FilterKehadiranSesi>('semua');
  const [cari, setCari] = useState('');

  const sesiAktifAtauPertama = daftarSesi.find((s) => s.status === 'dibuka') ?? daftarSesi[0];
  const sesiDipilih = daftarSesi.find((s) => s.id === selectedId) ?? sesiAktifAtauPertama ?? null;

  const {
    rows,
    summary,
    loading: presensiLoading,
    error: presensiError,
    dariCache: presensiCache,
    tertunda: presensiTertunda,
    ubahStatus,
    muatUlang: muatUlangPresensi,
  } = useAttendance(sesiDipilih);

  const syncState = useNetworkSyncState({
    dariCache: meta.dariCache || presensiCache,
    tertunda: meta.tertundaIds.size > 0 || presensiTertunda,
  });

  const [barisDipilih, setBarisDipilih] = useState<SessionAttendanceRow | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<{
    baris: SessionAttendanceRow;
    target: TargetStatusPresensiAsprak;
  } | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [errAksi, setErrAksi] = useState<string | null>(null);

  const opsiPilihSesi: FilterTabOption<string>[] = useMemo(
    () =>
      daftarSesi.map((s) => ({
        value: s.id,
        label: `${s.nama} (${s.kelas})`,
      })),
    [daftarSesi]
  );

  const opsiFilterStatus: FilterTabOption<FilterKehadiranSesi>[] = useMemo(
    () => [
      { value: 'semua', label: 'Semua', badge: rows.length },
      { value: 'hadir', label: 'Hadir', badge: summary.hadirTotal },
      { value: 'terlambat', label: 'Terlambat', badge: summary.terlambat },
      { value: 'izin', label: 'Izin', badge: summary.izinDisetujui },
      {
        value: 'belum_alfa',
        label: sesiDipilih?.status === 'ditutup' ? 'Alfa' : 'Belum',
        badge: summary.alfaAtauBelum,
      },
    ],
    [
      rows.length,
      sesiDipilih?.status,
      summary.alfaAtauBelum,
      summary.hadirTotal,
      summary.izinDisetujui,
      summary.terlambat,
    ]
  );

  const filteredRows = useMemo(
    () => filterBarisPresensi(rows, filterStatus, cari),
    [cari, filterStatus, rows]
  );

  const bukaKelola = useCallback((item: SessionAttendanceRow) => {
    setErrAksi(null);
    setBarisDipilih(item);
  }, []);

  const bukaIzinSesi = useCallback(() => {
    if (!sesiDipilih) return;
    router.push(`/asprak/sesi/${sesiDipilih.id}?tab=izin`);
  }, [router, sesiDipilih]);

  const pilihTarget = useCallback(
    (baris: SessionAttendanceRow, target: TargetStatusPresensiAsprak) => {
      setBarisDipilih(null);
      setErrAksi(null);
      setKonfirmasi({ baris, target });
    },
    []
  );

  const jalankanSimpan = useCallback(async () => {
    if (!konfirmasi || menyimpan) return;
    setMenyimpan(true);
    setErrAksi(null);
    try {
      await ubahStatus(konfirmasi.baris, konfirmasi.target);
      setKonfirmasi(null);
    } catch (e) {
      setErrAksi(e instanceof Error ? e.message : 'Gagal memperbarui status presensi.');
    } finally {
      setMenyimpan(false);
    }
  }, [konfirmasi, menyimpan, ubahStatus]);

  const header = (
    <View style={styles.inner}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Rekap Presensi</Text>
        <Text style={styles.subtitle}>
          Pemantauan dan pengelolaan kehadiran praktikan pada sesi tanggung jawabmu
        </Text>
      </View>

      <SyncStatusBanner
        mode={syncState.mode}
        onRetry={() => {
          muatUlangSesi();
          muatUlangPresensi();
        }}
      />

      {opsiPilihSesi.length > 0 && sesiDipilih && (
        <FilterTabs
          variant="pills"
          options={opsiPilihSesi}
          value={sesiDipilih.id}
          onChange={setSelectedId}
          accessibilityLabel="Pilih sesi praktikum"
        />
      )}

      {sesiDipilih && (
        <>
          <Pressable
            onPress={() => router.push(`/asprak/sesi/${sesiDipilih.id}`)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.sesiSummaryCard, pressed && { opacity: 0.9 }]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.sesiSummaryTop}>
                <SessionStatusBadge status={sesiDipilih.status} />
                <Text style={styles.sesiTime}>
                  {formatTanggalRingkasWib(sesiDipilih.waktuMulai)} •{' '}
                  {formatRentangJamWib(sesiDipilih.waktuMulai, sesiDipilih.waktuSelesai)}
                </Text>
              </View>
              <Text style={styles.sesiName}>{sesiDipilih.nama}</Text>
              <Text style={styles.sesiMeta}>
                Kelas {sesiDipilih.kelas} • {sesiDipilih.ruang}
              </Text>
            </View>
            <Ikon nama="panah" size={18} color={PRAKTO.primary} />
          </Pressable>

          <View style={styles.statsRow}>
            <StatCard
              label="Hadir"
              value={`${summary.hadirTotal}/${summary.totalPeserta}`}
              subtitle={`${summary.persenHadir}% kehadiran`}
              tone="emerald"
            />
            <StatCard
              label="Izin"
              value={summary.izinDisetujui}
              subtitle={
                summary.izinPending > 0
                  ? `${summary.izinPending} menunggu review`
                  : 'Izin disetujui'
              }
              tone={summary.izinPending > 0 ? 'amber' : 'default'}
              onPress={bukaIzinSesi}
            />
          </View>

          <FilterTabs
            variant="pills"
            options={opsiFilterStatus}
            value={filterStatus}
            onChange={setFilterStatus}
            accessibilityLabel="Filter status kehadiran"
          />

          <View style={styles.searchWrap}>
            <Ikon nama="cari" size={16} color={PRAKTO.muted} />
            <TextInput
              value={cari}
              onChangeText={setCari}
              placeholder="Cari nama atau NIM praktikan..."
              placeholderTextColor={PRAKTO.muted}
              style={styles.searchInput}
            />
          </View>
        </>
      )}
    </View>
  );

  const errorAktif = sesiError ?? presensiError;
  const loadingAktif = sesiLoading || (!!sesiDipilih && presensiLoading);

  const emptyComp = errorAktif ? (
    <ErrorState
      pesan={errorAktif}
      onCoba={() => {
        muatUlangSesi();
        muatUlangPresensi();
      }}
    />
  ) : loadingAktif ? (
    <LoadingState teks="Memuat rekap presensi..." />
  ) : belumAdaPenugasan ? (
    <EmptyState
      ikon="kunci"
      judul="Belum ada penugasan laboratorium"
      deskripsi="Hubungi Aslab agar akunmu didaftarkan sebagai Asprak pada laboratorium terkait."
    />
  ) : !sesiDipilih ? (
    <EmptyState
      ikon="kosong"
      judul="Belum ada sesi praktikum"
      deskripsi="Buat jadwal sesi di tab Jadwal untuk mulai memantau rekap presensi."
    />
  ) : (
    <EmptyState
      ikon="kosong"
      judul="Tidak ada data praktikan"
      deskripsi="Ubah filter atau kata kunci pencarian untuk melihat daftar kehadiran lainnya."
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <FlatList
        data={loadingAktif || errorAktif ? [] : filteredRows}
        keyExtractor={(item) => item.praktikanId}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 114 },
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 12 }}
        ListEmptyComponent={<View style={styles.inner}>{emptyComp}</View>}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <View style={styles.inner}>
            <AttendanceListItem
              item={item}
              onManage={bukaKelola}
              onInspectLeave={bukaIzinSesi}
            />
          </View>
        )}
      />

      <AttendanceStatusSelector
        visible={!!barisDipilih}
        baris={barisDipilih}
        sesiDitutup={sesiDipilih?.status === 'ditutup'}
        onClose={() => setBarisDipilih(null)}
        onSelectStatus={pilihTarget}
      />

      <ConfirmActionModal
        visible={!!konfirmasi}
        onClose={() => setKonfirmasi(null)}
        onConfirm={jalankanSimpan}
        ikon={konfirmasi?.target === 'TIDAK_HADIR' ? 'peringatan' : 'centang'}
        tone={konfirmasi?.target === 'TIDAK_HADIR' ? 'danger' : 'primary'}
        title="Konfirmasi Perubahan Presensi"
        message={
          konfirmasi
            ? `Perbarui status kehadiran ${konfirmasi.baris.nama} (NIM ${konfirmasi.baris.nim})? Perubahan disinkronkan secara atomic dengan data izin dan denda.`
            : ''
        }
        confirmLabel="Ya, Simpan Status"
        loading={menyimpan}
        errorMessage={errAksi}
      />
    </View>
  );
}

function Separator() {
  return <View style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 13 },
  headerBlock: { gap: 2 },
  title: { fontSize: 22, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 12.5, color: PRAKTO.sub },
  sesiSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  sesiSummaryTop: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  sesiTime: { fontSize: 11.5, fontFamily: PRAKTO.mono, color: PRAKTO.sub },
  sesiName: { fontSize: 16, fontWeight: '800', color: PRAKTO.text, marginTop: 2 },
  sesiMeta: { fontSize: 12.5, color: PRAKTO.sub },
  statsRow: { flexDirection: 'row', gap: 10 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PRAKTO.card,
    borderRadius: 13,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: PRAKTO.text },
});
