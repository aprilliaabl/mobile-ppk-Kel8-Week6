import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { AksiSesi } from '../../../components/AksiSesi';
import { PRAKTO } from '../../../components/AuthShell';
import { ConfirmActionModal } from '../../../components/ConfirmActionModal';
import { EmptyState } from '../../../components/EmptyState';
import { FilterTabs, type FilterTabOption } from '../../../components/FilterTabs';
import { Ikon } from '../../../components/Ikon';
import { KontrolSesi } from '../../../components/KontrolSesi';
import { SessionStatusBadge } from '../../../components/SessionStatusBadge';
import { ErrorState, LoadingState } from '../../../components/StateView';
import type { PengajuanIzin } from '../../../constants/types';
import {
  formatJamWib,
  formatRentangJamWib,
  formatTanggalRingkasWib,
} from '../../../features/lab-monitoring/utils/wibTime';
import { AttendanceListItem } from '../../../features/practical-session/components/AttendanceListItem';
import { AttendanceStatusSelector } from '../../../features/practical-session/components/AttendanceStatusSelector';
import { LeaveRequestCard } from '../../../features/practical-session/components/LeaveRequestCard';
import { useAttendance } from '../../../features/practical-session/hooks/useAttendance';
import { useLeaveRequests } from '../../../features/practical-session/hooks/useLeaveRequests';
import { useSessionDetail } from '../../../features/practical-session/hooks/useSessionDetail';
import type {
  SessionAttendanceRow,
  TargetStatusPresensiAsprak,
} from '../../../features/practical-session/types';
import {
  filterBarisPresensi,
  type FilterKehadiranSesi,
} from '../../../features/practical-session/utils/attendanceUtils';

type TabDetail = 'presensi' | 'izin';
type ListEntry =
  | { kind: 'presensi'; data: SessionAttendanceRow }
  | { kind: 'izin'; data: PengajuanIzin };

function labelTargetStatus(target: TargetStatusPresensiAsprak, sesiDitutup: boolean): string {
  if (target === 'TEPAT_WAKTU') return 'Hadir Tepat Waktu';
  if (target === 'TERLAMBAT') return 'Hadir Terlambat';
  if (target === 'IZIN') return 'Izin Disetujui';
  return sesiDitutup ? 'Alfa (Tidak Hadir)' : 'Belum Hadir';
}

/** Halaman Kontrol Sesi & Manajemen Presensi/Izin Asprak (FR-12). */
export default function AsprakDetailSesi() {
  const { id, tab: initialTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    sesi,
    loading: sesiLoading,
    error: sesiError,
    dariCache: sesiCache,
    tertunda: sesiTertunda,
    muatUlang: muatUlangSesi,
  } = useSessionDetail(id);

  const {
    rows,
    summary,
    loading: presensiLoading,
    error: presensiError,
    dariCache: presensiCache,
    ubahStatus,
    muatUlang: muatUlangPresensi,
  } = useAttendance(sesi);

  const {
    daftarIzin,
    pendingCount,
    disetujuiCount,
    loading: izinLoading,
    error: izinError,
    prosesIzin,
    muatUlang: muatUlangIzin,
  } = useLeaveRequests(id);

  const [tab, setTab] = useState<TabDetail>(() => (initialTab === 'izin' ? 'izin' : 'presensi'));
  const [filterPresensi, setFilterPresensi] = useState<FilterKehadiranSesi>('semua');
  const [cari, setCari] = useState('');

  // State pemilihan & konfirmasi perubahan status presensi manual
  const [barisDipilih, setBarisDipilih] = useState<SessionAttendanceRow | null>(null);
  const [konfirmasiPresensi, setKonfirmasiPresensi] = useState<{
    baris: SessionAttendanceRow;
    target: TargetStatusPresensiAsprak;
  } | null>(null);
  const [menyimpanPresensi, setMenyimpanPresensi] = useState(false);
  const [errPresensiAksi, setErrPresensiAksi] = useState<string | null>(null);

  // State konfirmasi persetujuan / penolakan izin
  const [konfirmasiIzin, setKonfirmasiIzin] = useState<{
    izin: PengajuanIzin;
    keputusan: 'disetujui' | 'ditolak';
  } | null>(null);
  const [memprosesIzinId, setMemprosesIzinId] = useState<string | null>(null);
  const [errIzinAksi, setErrIzinAksi] = useState<string | null>(null);

  const filteredRows = useMemo(
    () => filterBarisPresensi(rows, filterPresensi, cari),
    [cari, filterPresensi, rows]
  );

  const tabOptions: FilterTabOption<TabDetail>[] = useMemo(
    () => [
      { value: 'presensi', label: 'Presensi Kelas', badge: rows.length },
      { value: 'izin', label: 'Pengajuan Izin', badge: pendingCount || daftarIzin.length },
    ],
    [daftarIzin.length, pendingCount, rows.length]
  );

  const subFilterOptions: FilterTabOption<FilterKehadiranSesi>[] = useMemo(
    () => [
      { value: 'semua', label: 'Semua', badge: rows.length },
      { value: 'hadir', label: 'Hadir', badge: summary.hadirTotal },
      { value: 'terlambat', label: 'Terlambat', badge: summary.terlambat },
      { value: 'izin', label: 'Izin', badge: summary.izinDisetujui },
      {
        value: 'belum_alfa',
        label: sesi?.status === 'ditutup' ? 'Alfa' : 'Belum',
        badge: summary.alfaAtauBelum,
      },
    ],
    [
      rows.length,
      sesi?.status,
      summary.alfaAtauBelum,
      summary.hadirTotal,
      summary.izinDisetujui,
      summary.terlambat,
    ]
  );

  const listData: ListEntry[] = useMemo(() => {
    if (tab === 'presensi') {
      return filteredRows.map((data) => ({ kind: 'presensi', data }));
    }
    return daftarIzin.map((data) => ({ kind: 'izin', data }));
  }, [daftarIzin, filteredRows, tab]);

  const bukaKelolaPresensi = useCallback((item: SessionAttendanceRow) => {
    setErrPresensiAksi(null);
    setBarisDipilih(item);
  }, []);

  const lompatKeTabIzin = useCallback(() => {
    setTab('izin');
  }, []);

  const pilihTargetStatus = useCallback(
    (baris: SessionAttendanceRow, target: TargetStatusPresensiAsprak) => {
      setBarisDipilih(null);
      setErrPresensiAksi(null);
      setKonfirmasiPresensi({ baris, target });
    },
    []
  );

  const jalankanUbahPresensi = useCallback(async () => {
    if (!konfirmasiPresensi || menyimpanPresensi) return;
    setMenyimpanPresensi(true);
    setErrPresensiAksi(null);
    try {
      await ubahStatus(konfirmasiPresensi.baris, konfirmasiPresensi.target);
      setKonfirmasiPresensi(null);
    } catch (e) {
      setErrPresensiAksi(e instanceof Error ? e.message : 'Gagal memperbarui status presensi.');
    } finally {
      setMenyimpanPresensi(false);
    }
  }, [konfirmasiPresensi, menyimpanPresensi, ubahStatus]);

  const mintaSetujuiIzin = useCallback((item: PengajuanIzin) => {
    setErrIzinAksi(null);
    setKonfirmasiIzin({ izin: item, keputusan: 'disetujui' });
  }, []);

  const mintaTolakIzin = useCallback((item: PengajuanIzin) => {
    setErrIzinAksi(null);
    setKonfirmasiIzin({ izin: item, keputusan: 'ditolak' });
  }, []);

  const jalankanKeputusanIzin = useCallback(async () => {
    if (!konfirmasiIzin || memprosesIzinId) return;
    const { izin, keputusan } = konfirmasiIzin;
    setMemprosesIzinId(izin.id);
    setErrIzinAksi(null);
    try {
      await prosesIzin(izin, keputusan);
      setKonfirmasiIzin(null);
    } catch (e) {
      setErrIzinAksi(e instanceof Error ? e.message : 'Gagal memproses pengajuan izin.');
    } finally {
      setMemprosesIzinId(null);
    }
  }, [konfirmasiIzin, memprosesIzinId, prosesIzin]);

  if (sesiLoading) {
    return (
      <View style={[styles.kosongWrap, { paddingTop: insets.top + 20 }]}>
        <LoadingState teks="Memuat detail sesi..." />
      </View>
    );
  }

  if (sesiError) {
    return (
      <View style={[styles.kosongWrap, { paddingTop: insets.top + 20 }]}>
        <ErrorState pesan={sesiError} onCoba={muatUlangSesi} />
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  if (!sesi) {
    return (
      <View style={[styles.kosongWrap, { paddingTop: insets.top + 20 }]}>
        <EmptyState
          ikon="kosong"
          judul="Sesi tidak ditemukan"
          deskripsi="Sesi yang dicari sudah dihapus atau bukan bagian dari tanggung jawabmu."
        />
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const sesiDitutup = sesi.status === 'ditutup';
  const sedangCache = sesiCache || presensiCache;

  const header = (
    <View style={styles.inner}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.backBtn}>
          <Ikon nama="kembali" size={18} color={PRAKTO.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Kontrol Sesi</Text>
          <Text style={styles.topSub}>
            Kelas {sesi.kelas} • {formatTanggalRingkasWib(sesi.waktuMulai)}
          </Text>
        </View>
        <SessionStatusBadge status={sesi.status} size="md" />
      </View>

      {(sedangCache || sesiTertunda) && (
        <View style={styles.syncBanner}>
          <Text style={styles.syncBannerText}>
            {sesiTertunda
              ? 'Menyinkronkan perubahan status sesi ke server…'
              : 'Menampilkan data tersimpan di perangkat. Pembaruan otomatis aktif saat koneksi kembali.'}
          </Text>
        </View>
      )}

      {/* Hero Ringkasan Presensi */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroTime}>
            {formatRentangJamWib(sesi.waktuMulai, sesi.waktuSelesai)}
          </Text>
          <View style={styles.heroPctBadge}>
            <Text style={styles.heroPctText}>{summary.persenHadir}% hadir</Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>{sesi.nama}</Text>

        <View style={styles.heroMetricRow}>
          <Text style={styles.heroBigNum}>
            {summary.hadirTotal}
            <Text style={styles.heroBigTotal}>/{summary.totalPeserta}</Text>
          </Text>
          <Text style={styles.heroMetricLabel}>praktikan hadir</Text>
        </View>

        <View style={styles.heroProgressTrack}>
          <View style={[styles.heroProgressFill, { width: `${summary.persenHadir}%` }]} />
        </View>

        <Text style={styles.heroMetaFoot}>
          {summary.tepatWaktu} tepat waktu • {summary.terlambat} terlambat • {disetujuiCount} izin •{' '}
          {summary.alfaAtauBelum} {sesiDitutup ? 'alfa' : 'belum hadir'}
        </Text>
      </View>

      {/* Kartu Info Sesi & Edit/Hapus */}
      <View style={styles.detailCard}>
        <BarisInfo label="Laboratorium" value={`${sesi.ruang} (Radius ${sesi.radius ?? 25} m)`} />
        <BarisInfo
          label="Jadwal (WIB)"
          value={`${formatTanggalRingkasWib(sesi.waktuMulai)} • ${formatRentangJamWib(
            sesi.waktuMulai,
            sesi.waktuSelesai
          )}`}
        />
        <BarisInfo
          label="Toleransi & Denda"
          value={`Grace ${sesi.gracePeriodMenit ?? 15} menit • Denda Rp${(
            sesi.nominalDenda ?? 10000
          ).toLocaleString('id-ID')}`}
        />
        {!!sesi.dibukaPada && (
          <BarisInfo
            label="Dibuka pada"
            value={`${formatTanggalRingkasWib(sesi.dibukaPada)}, ${formatJamWib(sesi.dibukaPada)} WIB`}
          />
        )}
        {!!sesi.ditutupPada && (
          <BarisInfo
            label="Ditutup pada"
            value={`${formatTanggalRingkasWib(sesi.ditutupPada)}, ${formatJamWib(sesi.ditutupPada)} WIB`}
          />
        )}
        {!!sesi.catatan && <BarisInfo label="Catatan sesi" value={sesi.catatan} />}
        <AksiSesi sesi={sesi} />
      </View>

      {/* Tab Utama Presensi vs Izin */}
      <FilterTabs
        options={tabOptions}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Pilih tab presensi atau izin"
      />

      {tab === 'presensi' && (
        <View style={styles.filterBlock}>
          <FilterTabs
            variant="pills"
            options={subFilterOptions}
            value={filterPresensi}
            onChange={setFilterPresensi}
            accessibilityLabel="Filter status presensi praktikan"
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
        </View>
      )}
    </View>
  );

  const tabLoading = tab === 'presensi' ? presensiLoading : izinLoading;
  const tabError = tab === 'presensi' ? presensiError : izinError;
  const tabMuatUlang = tab === 'presensi' ? muatUlangPresensi : muatUlangIzin;

  const listEmpty = tabError ? (
    <ErrorState pesan={tabError} onCoba={tabMuatUlang} />
  ) : tabLoading ? (
    <LoadingState
      teks={tab === 'presensi' ? 'Memuat daftar presensi kelas...' : 'Memuat pengajuan izin...'}
    />
  ) : tab === 'presensi' ? (
    <EmptyState
      ikon="kosong"
      judul={cari || filterPresensi !== 'semua' ? 'Tidak ada praktikan cocok' : 'Belum ada data praktikan'}
      deskripsi={
        cari || filterPresensi !== 'semua'
          ? 'Coba ubah filter status atau kata kunci pencarian.'
          : 'Daftar praktikan kelas akan tampil setelah anggota terdaftar di laboratorium atau praktikan melakukan presensi.'
      }
    />
  ) : (
    <EmptyState
      ikon="kosong"
      judul="Belum ada pengajuan izin"
      deskripsi="Pengajuan izin praktikan untuk sesi ini akan tampil di sini beserta klasifikasi AI sebagai referensi."
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <FlatList
        data={tabLoading || tabError ? [] : listData}
        keyExtractor={(entry) =>
          entry.kind === 'presensi' ? `p-${entry.data.praktikanId}` : `i-${entry.data.id}`
        }
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 12 }}
        ListEmptyComponent={<View style={styles.inner}>{listEmpty}</View>}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <View style={styles.inner}>
            {item.kind === 'presensi' ? (
              <AttendanceListItem
                item={item.data}
                onManage={bukaKelolaPresensi}
                onInspectLeave={lompatKeTabIzin}
              />
            ) : (
              <LeaveRequestCard
                item={item.data}
                processing={memprosesIzinId === item.data.id}
                onApprove={mintaSetujuiIzin}
                onReject={mintaTolakIzin}
              />
            )}
          </View>
        )}
      />

      {/* Footer Kontrol Buka / Tutup Sesi */}
      <View style={[styles.footerWrap, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={{ maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          <KontrolSesi
            sesi={sesi}
            jumlahHadir={summary.hadirTotal}
            totalPeserta={summary.totalPeserta}
          />
        </View>
      </View>

      {/* Bottom Sheet Pilihan Status Presensi */}
      <AttendanceStatusSelector
        visible={!!barisDipilih}
        baris={barisDipilih}
        sesiDitutup={sesiDitutup}
        onClose={() => setBarisDipilih(null)}
        onSelectStatus={pilihTargetStatus}
      />

      {/* Modal Konfirmasi Perubahan Status Presensi */}
      <ConfirmActionModal
        visible={!!konfirmasiPresensi}
        onClose={() => setKonfirmasiPresensi(null)}
        onConfirm={jalankanUbahPresensi}
        ikon={konfirmasiPresensi?.target === 'TIDAK_HADIR' ? 'peringatan' : 'centang'}
        tone={konfirmasiPresensi?.target === 'TIDAK_HADIR' ? 'danger' : 'primary'}
        title="Konfirmasi Perubahan Presensi"
        message={
          konfirmasiPresensi
            ? `Ubah status kehadiran ${konfirmasiPresensi.baris.nama} (NIM ${konfirmasiPresensi.baris.nim}) menjadi "${labelTargetStatus(
                konfirmasiPresensi.target,
                sesiDitutup
              )}"? Perubahan disinkronkan secara atomic bersama data izin dan denda.`
            : ''
        }
        confirmLabel="Ya, Simpan Status"
        loading={menyimpanPresensi}
        errorMessage={errPresensiAksi}
      />

      {/* Modal Konfirmasi Keputusan Izin */}
      <ConfirmActionModal
        visible={!!konfirmasiIzin}
        onClose={() => setKonfirmasiIzin(null)}
        onConfirm={jalankanKeputusanIzin}
        ikon={konfirmasiIzin?.keputusan === 'disetujui' ? 'centang' : 'peringatan'}
        tone={konfirmasiIzin?.keputusan === 'ditolak' ? 'danger' : 'success'}
        title={
          konfirmasiIzin?.keputusan === 'disetujui'
            ? 'Setujui Pengajuan Izin?'
            : 'Tolak Pengajuan Izin?'
        }
        message={
          konfirmasiIzin
            ? konfirmasiIzin.keputusan === 'disetujui'
              ? `Setujui izin ${konfirmasiIzin.izin.namaPraktikan} pada ${konfirmasiIzin.izin.namaSesi} (${konfirmasiIzin.izin.kelas})? Status presensi praktikan akan menjadi Izin dan denda belum lunas dibebaskan secara atomic.`
              : `Tolak pengajuan izin dari ${konfirmasiIzin.izin.namaPraktikan}? Praktikan tetap wajib melakukan presensi atau berstatus tidak hadir.`
            : ''
        }
        confirmLabel={
          konfirmasiIzin?.keputusan === 'disetujui' ? 'Ya, Setujui Izin' : 'Ya, Tolak Izin'
        }
        loading={!!memprosesIzinId}
        errorMessage={errIzinAksi}
      />
    </View>
  );
}

function Separator() {
  return <View style={{ height: 10 }} />;
}

function BarisInfo({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  topTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  topSub: { fontSize: 12, color: PRAKTO.sub, marginTop: 1 },
  syncBanner: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  syncBannerText: { fontSize: 12, fontWeight: '600', color: PRAKTO.amber, lineHeight: 17 },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 22,
    padding: 18,
    gap: 8,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 4,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroTime: { color: '#D1FAE5', fontSize: 12, fontFamily: PRAKTO.mono, fontWeight: '600' },
  heroPctBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroPctText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  heroMetricRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 },
  heroBigNum: { fontSize: 34, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 },
  heroBigTotal: { fontSize: 20, fontWeight: '600', color: '#A7F3D0' },
  heroMetricLabel: { fontSize: 13, color: '#D1FAE5', fontWeight: '600' },
  heroProgressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  heroProgressFill: { height: '100%', borderRadius: 999, backgroundColor: '#FFFFFF' },
  heroMetaFoot: { fontSize: 11.5, color: '#D1FAE5', marginTop: 2 },
  detailCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 11,
  },
  infoRow: { gap: 2 },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: PRAKTO.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  infoValue: { fontSize: 13.5, fontWeight: '600', color: PRAKTO.text },
  filterBlock: { gap: 10 },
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
  footerWrap: {
    backgroundColor: PRAKTO.card,
    borderTopWidth: 1,
    borderTopColor: PRAKTO.border,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  kosongWrap: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  backFallbackBtn: {
    backgroundColor: PRAKTO.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  backFallbackText: { color: '#FFFFFF', fontWeight: '700' },
});
