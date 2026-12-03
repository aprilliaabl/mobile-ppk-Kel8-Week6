import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { useTagihanPraktikan } from '../../../constants/dendaStore';
import { useRiwayatIzinPraktikan } from '../../../constants/izinStore';
import { cekSudahPresensi, useRiwayatPraktikan } from '../../../constants/presensiStore';
import { useSesiPraktikan } from '../../../constants/sesiStore';
import type { StatusIzin, StatusTagihanDenda } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';

type TabRekap = 'semua' | 'hadir' | 'izin' | 'denda';

function badgeIzin(status: StatusIzin) {
  if (status === 'disetujui') {
    return { bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary, label: 'IZIN DISETUJUI • BEBAS DENDA' };
  }
  if (status === 'ditolak') {
    return { bg: PRAKTO.redSoft, fg: PRAKTO.red, label: 'DITOLAK' };
  }
  return { bg: PRAKTO.amberSoft, fg: PRAKTO.amber, label: 'MENUNGGU' };
}

function badgeTagihan(status: StatusTagihanDenda) {
  if (status === 'LUNAS') {
    return { bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary, label: 'LUNAS' };
  }
  if (status === 'DIBEBASKAN') {
    return { bg: 'rgba(124, 58, 237, 0.12)', fg: '#6D28D9', label: 'DIBEBASKAN (IZIN)' };
  }
  if (status === 'PENDING') {
    return { bg: PRAKTO.amberSoft, fg: PRAKTO.amber, label: 'MEMPROSES PEMBAYARAN' };
  }
  if (status === 'FAILED') {
    return { bg: PRAKTO.redSoft, fg: PRAKTO.red, label: 'PEMBAYARAN GAGAL' };
  }
  return { bg: PRAKTO.redSoft, fg: PRAKTO.red, label: 'BELUM DIBAYAR' };
}

/** FR-09, FR-14, FR-15, FR-16: Rekap Kehadiran, Izin, dan Denda Praktikan bertema Prakto. */
export default function RiwayatPraktikan() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const praktikan = useCurrentUser('praktikan');
  const sesiList = useSesiPraktikan(praktikan);
  const riwayat = useRiwayatPraktikan(praktikan.id);
  const daftarIzin = useRiwayatIzinPraktikan(praktikan.id);
  const daftarTagihan = useTagihanPraktikan(praktikan.id);

  const [cari, setCari] = useState('');
  const [tab, setTab] = useState<TabRekap>('semua');

  const sesiBerjalan = sesiList.filter((s) => s.status !== 'belum_dibuka');
  const hadirCount = riwayat.length;
  const izinDisetujuiIds = new Set(
    daftarIzin.filter((i) => i.status === 'disetujui').map((i) => i.sesiId)
  );
  const izinCount = izinDisetujuiIds.size;
  const alfaCount = sesiList.filter(
    (s) =>
      s.status === 'ditutup' &&
      !cekSudahPresensi(s.id, praktikan.id) &&
      !izinDisetujuiIds.has(s.id)
  ).length;
  const persenHadir =
    sesiBerjalan.length > 0
      ? Math.min(100, Math.round((hadirCount / sesiBerjalan.length) * 100))
      : hadirCount > 0
      ? 100
      : 0;

  const tagihanBelumBayar = daftarTagihan.filter(
    (t) => t.status === 'BELUM_DIBAYAR' || t.status === 'FAILED'
  );
  const totalDendaBelumDibayar = tagihanBelumBayar.reduce(
    (acc, curr) => acc + curr.nominal,
    0
  );

  const q = cari.trim().toLowerCase();
  const tagihanFiltered = useMemo(
    () =>
      daftarTagihan.filter(
        (t) =>
          !q ||
          t.namaSesi.toLowerCase().includes(q) ||
          t.tanggalTagihan.toLowerCase().includes(q) ||
          t.status.toLowerCase().includes(q)
      ),
    [daftarTagihan, q]
  );
  const riwayatFiltered = useMemo(
    () =>
      riwayat.filter(
        (r) =>
          !q ||
          r.namaSesi.toLowerCase().includes(q) ||
          r.tanggal.toLowerCase().includes(q) ||
          r.kelas.toLowerCase().includes(q)
      ),
    [riwayat, q]
  );
  const izinFiltered = useMemo(
    () =>
      daftarIzin.filter(
        (i) =>
          !q ||
          i.namaSesi.toLowerCase().includes(q) ||
          i.alasan.toLowerCase().includes(q) ||
          i.tanggalPengajuan.toLowerCase().includes(q)
      ),
    [daftarIzin, q]
  );

  const tampilDenda = tab === 'semua' || tab === 'denda';
  const tampilHadir = tab === 'semua' || tab === 'hadir';
  const tampilIzin = tab === 'semua' || tab === 'izin';

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 114 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Riwayat Kehadiran</Text>
            <Text style={styles.pageSub}>
              {praktikan.nama} •{' '}
              {praktikan.kelasList?.length
                ? `Kelas ${praktikan.kelasList.join(', ')}`
                : 'Rekap, Izin & Denda'}
            </Text>
          </View>
          <View
            style={[
              styles.statPill,
              {
                backgroundColor:
                  totalDendaBelumDibayar > 0 ? PRAKTO.redSoft : PRAKTO.emeraldSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.statPillText,
                {
                  color:
                    totalDendaBelumDibayar > 0 ? PRAKTO.red : PRAKTO.primary,
                },
              ]}
            >
              {totalDendaBelumDibayar > 0
                ? `${tagihanBelumBayar.length} Denda`
                : 'Bebas Denda'}
            </Text>
          </View>
        </View>

        {/* Hero Card Emerald */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroCaption}>Tingkat Kehadiran</Text>
              <Text style={styles.heroPercent}>{persenHadir}%</Text>
            </View>
            <View style={styles.heroMetrics}>
              <View style={styles.metricCol}>
                <Text style={styles.metricVal}>{hadirCount}</Text>
                <Text style={styles.metricLbl}>Hadir</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricCol}>
                <Text style={styles.metricVal}>{izinCount}</Text>
                <Text style={styles.metricLbl}>Izin</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricCol}>
                <Text style={styles.metricVal}>{alfaCount}</Text>
                <Text style={styles.metricLbl}>Alfa</Text>
              </View>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${persenHadir}%` }]} />
          </View>
        </View>

        {/* Search Input */}
        <View style={styles.searchBox}>
          <Ikon nama="cari" size={18} color={PRAKTO.sub} />
          <TextInput
            value={cari}
            onChangeText={setCari}
            placeholder="Cari mata kuliah, tanggal, atau status..."
            placeholderTextColor={PRAKTO.muted}
            style={styles.searchInput}
          />
          {!!cari && (
            <Pressable onPress={() => setCari('')} hitSlop={8}>
              <Text style={styles.clearSearch}>✕</Text>
            </Pressable>
          )}
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'semua', label: 'Semua' },
              { key: 'hadir', label: `Hadir (${riwayat.length})` },
              { key: 'izin', label: `Izin (${daftarIzin.length})` },
              { key: 'denda', label: `Denda (${daftarTagihan.length})` },
            ] as const
          ).map((f) => {
            const aktif = tab === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setTab(f.key)}
                style={[styles.filterChip, aktif && styles.filterChipActive]}
              >
                <Text
                  style={[styles.filterText, aktif && styles.filterTextActive]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Tagihan Denda (SRS 5 & SRS 6) */}
        {tampilDenda && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Tagihan Denda Keterlambatan</Text>
                {totalDendaBelumDibayar > 0 && (
                  <Text style={styles.sectionAmount}>
                    Total belum dibayar: Rp {totalDendaBelumDibayar.toLocaleString('id-ID')}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={() => router.push('/praktikan/pembayaran' as never)}
                accessibilityRole="button"
                style={styles.riwayatBayarLink}
              >
                <Text style={styles.riwayatBayarText}>Riwayat Bayar →</Text>
              </Pressable>
            </View>
            {tagihanFiltered.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Tidak ada tagihan denda</Text>
                <Text style={styles.emptySub}>
                  Presensi tepat waktu atau izin yang disetujui tidak dikenakan denda.
                </Text>
              </View>
            ) : (
              tagihanFiltered.map((tagihan) => {
                const b = badgeTagihan(tagihan.status);
                const bisaBayar =
                  tagihan.status === 'BELUM_DIBAYAR' ||
                  tagihan.status === 'PENDING' ||
                  tagihan.status === 'FAILED';
                const labelBayar =
                  tagihan.status === 'PENDING'
                    ? 'Lanjutkan / Cek Status'
                    : tagihan.status === 'FAILED'
                    ? 'Bayar Ulang'
                    : 'Bayar Sekarang';

                return (
                  <View
                    key={tagihan.id}
                    style={[
                      styles.card,
                      (tagihan.status === 'BELUM_DIBAYAR' ||
                        tagihan.status === 'FAILED') && {
                        borderColor: PRAKTO.redBorder,
                      },
                    ]}
                  >
                    <View style={styles.cardTop}>
                      <View style={[styles.pill, { backgroundColor: b.bg }]}>
                        <Text style={[styles.pillText, { color: b.fg }]}>
                          {b.label}
                        </Text>
                      </View>
                      <Text style={styles.monoMeta}>{tagihan.tanggalTagihan}</Text>
                    </View>
                    <View style={styles.dendaTitleRow}>
                      <Text style={[styles.cardTitle, { flex: 1 }]}>
                        {tagihan.namaSesi}
                      </Text>
                      <Text style={styles.dendaNominal}>
                        Rp {tagihan.nominal.toLocaleString('id-ID')}
                      </Text>
                    </View>
                    <Text style={styles.cardSub}>
                      Terlambat {tagihan.menitKeterlambatan} menit • {tagihan.alasan}
                    </Text>
                    {tagihan.status === 'DIBEBASKAN' && !!tagihan.alasanPembebasan && (
                      <Text style={styles.excusedText}>{tagihan.alasanPembebasan}</Text>
                    )}
                    {tagihan.status === 'LUNAS' && (
                      <Text style={styles.noteLunas}>
                        Lunas{tagihan.metodePembayaran ? ` via ${tagihan.metodePembayaran.toUpperCase()}` : ''} (status kehadiran tetap tercatat terlambat)
                      </Text>
                    )}
                    {bisaBayar && (
                      <Pressable
                        onPress={() => router.push(`/praktikan/bayar/${tagihan.id}` as never)}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.9 }]}
                      >
                        <Text style={styles.payBtnText}>{labelBayar}</Text>
                        <Ikon nama="panahKanan" size={14} color="#FFFFFF" />
                      </Pressable>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Riwayat Kehadiran */}
        {tampilHadir && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Riwayat Kehadiran</Text>
            {riwayatFiltered.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Belum ada riwayat presensi</Text>
                <Text style={styles.emptySub}>
                  Presensi yang kamu lakukan akan tercatat di sini beserta status ketepatan waktu.
                </Text>
              </View>
            ) : (
              riwayatFiltered.map((item, idx) => {
                const terlambat = item.terlambat === true;
                const menitTelat = item.menitTerlambat ?? 0;
                return (
                  <View key={`${item.sesiId}-${idx}`} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View
                        style={[
                          styles.pill,
                          {
                            backgroundColor: terlambat
                              ? PRAKTO.amberSoft
                              : PRAKTO.emeraldSoft,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pillText,
                            { color: terlambat ? PRAKTO.amber : PRAKTO.primary },
                          ]}
                        >
                          {terlambat
                            ? `TERLAMBAT${menitTelat > 0 ? ` +${menitTelat} MNT` : ''}`
                            : 'HADIR'}
                        </Text>
                      </View>
                      <Text style={styles.monoMeta}>
                        {item.tanggal} • {item.waktuKehadiran} WIB
                      </Text>
                    </View>
                    <Text style={styles.cardTitle}>{item.namaSesi}</Text>
                    <Text style={styles.cardSub}>
                      Kelas {item.kelas} •{' '}
                      {item.lokasi?.jarakMeter !== undefined
                        ? `GPS Tervalidasi (${item.lokasi.jarakMeter} m)`
                        : 'GPS Tervalidasi'}
                      {terlambat ? ' • Tagihan denda dibuat' : ''}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Status Pengajuan Izin */}
        {tampilIzin && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Status Pengajuan Izin</Text>
            {izinFiltered.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Belum ada pengajuan izin</Text>
                <Text style={styles.emptySub}>
                  Pengajuan izin ketidakhadiran yang kamu kirim akan terpantau secara real-time di sini.
                </Text>
              </View>
            ) : (
              izinFiltered.map((izin) => {
                const b = badgeIzin(izin.status);
                return (
                  <View key={izin.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={[styles.pill, { backgroundColor: b.bg }]}>
                        <Text style={[styles.pillText, { color: b.fg }]}>
                          {b.label}
                        </Text>
                      </View>
                      <Text style={styles.monoMeta}>
                        {izin.tanggalPengajuan} • {izin.waktuPengajuan} WIB
                      </Text>
                    </View>
                    <Text style={styles.cardTitle}>{izin.namaSesi}</Text>
                    <Text style={styles.cardSub}>
                      Kelas {izin.kelas} • &quot;{izin.alasan}&quot;
                    </Text>
                    {izin.status === 'disetujui' && (
                      <Text style={styles.excusedText}>
                        Tidak Hadir dengan Izin (Excused Absence) • Dibebaskan dari denda
                      </Text>
                    )}
                    {!!izin.diprosesOleh && (
                      <Text style={styles.processedBy}>
                        Diproses oleh {izin.diprosesOleh}
                      </Text>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pageTitle: { fontSize: 24, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.4 },
  pageSub: { fontSize: 13, color: PRAKTO.sub, marginTop: 2 },
  statPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statPillText: { fontSize: 12, fontWeight: '800' },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 24,
    padding: 20,
    gap: 16,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroCaption: { fontSize: 13, color: 'rgba(255,255,255,0.82)', fontWeight: '600' },
  heroPercent: { fontSize: 34, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.6, marginTop: 2 },
  heroMetrics: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  metricCol: { alignItems: 'center' },
  metricVal: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  metricLbl: { fontSize: 11.5, color: 'rgba(255,255,255,0.78)', fontWeight: '600' },
  metricDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.22)' },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.25)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PRAKTO.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: PRAKTO.text, paddingVertical: 10 },
  clearSearch: { fontSize: 14, fontWeight: '800', color: PRAKTO.sub },
  filterRow: { gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  filterChipActive: { backgroundColor: PRAKTO.primary, borderColor: PRAKTO.primary },
  filterText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.sub },
  filterTextActive: { color: '#FFFFFF' },
  sectionBlock: { gap: 10, marginTop: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  sectionAmount: { fontSize: 12.5, fontWeight: '800', color: PRAKTO.red, fontFamily: PRAKTO.mono, marginTop: 2 },
  riwayatBayarLink: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PRAKTO.emeraldSoft,
  },
  riwayatBayarText: { fontSize: 12, fontWeight: '800', color: PRAKTO.primary },
  payBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: PRAKTO.primary,
    borderRadius: 12,
    paddingVertical: 11,
  },
  payBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  monoMeta: { fontSize: 11.5, color: PRAKTO.sub, fontFamily: PRAKTO.mono },
  dendaTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
  dendaNominal: { fontSize: 15, fontWeight: '800', color: PRAKTO.text, fontFamily: PRAKTO.mono },
  cardTitle: { fontSize: 16, fontWeight: '800', color: PRAKTO.text },
  cardSub: { fontSize: 13, color: PRAKTO.sub, lineHeight: 18 },
  excusedText: { fontSize: 12, fontWeight: '700', color: '#6D28D9', marginTop: 2 },
  noteLunas: { fontSize: 12, fontWeight: '700', color: PRAKTO.primary, marginTop: 2 },
  processedBy: { fontSize: 12, fontWeight: '700', color: PRAKTO.primary, marginTop: 2 },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.text },
  emptySub: { fontSize: 12.5, color: PRAKTO.sub, textAlign: 'center', lineHeight: 18 },
});
