import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AksiSesi } from '../../../components/AksiSesi';
import { PRAKTO } from '../../../components/AuthShell';
import { DaftarIzinAsprak } from '../../../components/DaftarIzinAsprak';
import { Ikon } from '../../../components/Ikon';
import { KontrolSesi } from '../../../components/KontrolSesi';
import { RekapList } from '../../../components/RekapList';
import { StatusBadge } from '../../../components/StatusBadge';
import { useTagihanSesi } from '../../../constants/dendaStore';
import { formatJamRentang, formatTanggal, formatTanggalPanjang } from '../../../constants/format';
import { useDaftarIzinAsprak } from '../../../constants/izinStore';
import { useRekapSesi } from '../../../constants/sesiStore';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { useSessionDetail } from '../../../features/practical-session/hooks/useSessionDetail';

/** Halaman Kontrol Sesi Asprak: ringkasan sesi, buka/tutup presensi, rekap kehadiran, dan review izin. */
export default function AsprakDetailSesi() {
  const { id, tab: initialTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sesi, loading: sesiLoading, error: sesiError, muatUlang } = useSessionDetail(id);
  const rekap = useRekapSesi(id ?? '', 'asprak');
  const daftarIzin = useDaftarIzinAsprak(id, 'asprak');
  const tagihanList = useTagihanSesi(id ?? '', !!id);

  const [tab, setTab] = useState<'rekap' | 'izin'>(() => (initialTab === 'izin' ? 'izin' : 'rekap'));
  const [cari, setCari] = useState('');

  const dendaMap = useMemo(() => {
    const map: Record<string, (typeof tagihanList)[number]> = {};
    for (const t of tagihanList) {
      map[t.id] = t;
      if (t.presensiId) map[t.presensiId] = t;
    }
    return map;
  }, [tagihanList]);

  const izinPendingCount = daftarIzin.filter((i) => i.status === 'pending').length;
  const izinDisetujuiCount = daftarIzin.filter((i) => i.status === 'disetujui').length;

  const filteredRekap = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return rekap;
    return rekap.filter(
      (r) => r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q),
    );
  }, [cari, rekap]);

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
        <ErrorState pesan={sesiError} onCoba={muatUlang} />
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  if (!sesi) {
    return (
      <View style={[styles.kosongWrap, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.kosongTitle}>Sesi tidak ditemukan</Text>
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const persen = sesi.jumlahPeserta
    ? Math.min(100, Math.round((rekap.length / sesi.jumlahPeserta) * 100))
    : 0;

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          {/* Top Navigation Bar */}
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              style={styles.backBtn}
            >
              <Ikon nama="kembali" size={18} color={PRAKTO.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.topTitle}>Kontrol Sesi</Text>
              <Text style={styles.topSub}>
                {sesi.kelas} • {formatTanggal(sesi.waktuMulai)}
              </Text>
            </View>
            <StatusBadge status={sesi.status} />
          </View>

          {/* Emerald Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <Text style={styles.heroTime}>
                {formatJamRentang(sesi.waktuMulai, sesi.waktuSelesai)}
              </Text>
              <View style={styles.heroPctBadge}>
                <Text style={styles.heroPctText}>{persen}% hadir</Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>{sesi.nama}</Text>

            <View style={styles.heroMetricRow}>
              <Text style={styles.heroBigNum}>
                {rekap.length}
                <Text style={styles.heroBigTotal}>/{sesi.jumlahPeserta}</Text>
              </Text>
              <Text style={styles.heroMetricLabel}>mahasiswa hadir</Text>
            </View>

            <View style={styles.heroProgressTrack}>
              <View style={[styles.heroProgressFill, { width: `${persen}%` }]} />
            </View>

            <Text style={styles.heroMetaFoot}>
              {izinDisetujuiCount} izin disetujui • {izinPendingCount} menunggu review • Radius {sesi.radius ?? 25} m
            </Text>
          </View>

          {/* Detail Info + Edit/Hapus */}
          <View style={styles.detailCard}>
            <BarisInfo label="Laboratorium" value={sesi.ruang} />
            <BarisInfo
              label="Jadwal"
              value={`${formatTanggalPanjang(sesi.waktuMulai)} • ${formatJamRentang(sesi.waktuMulai, sesi.waktuSelesai)}`}
            />
            <BarisInfo
              label="Toleransi & Denda"
              value={`Grace ${sesi.gracePeriodMenit ?? 15} menit • Denda Rp${(sesi.nominalDenda ?? 10000).toLocaleString('id-ID')}`}
            />
            {!!sesi.catatan && <BarisInfo label="Catatan sesi" value={sesi.catatan} />}
            <AksiSesi sesi={sesi} />
          </View>

          {/* Segmented Control */}
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setTab('rekap')}
              accessibilityRole="button"
              style={[styles.segmentBtn, tab === 'rekap' && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, tab === 'rekap' && styles.segmentTextActive]}>
                Daftar Mahasiswa ({rekap.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('izin')}
              accessibilityRole="button"
              style={[styles.segmentBtn, tab === 'izin' && styles.segmentBtnActive]}
            >
              <View style={styles.izinTabRow}>
                <Text style={[styles.segmentText, tab === 'izin' && styles.segmentTextActive]}>
                  Review Izin ({daftarIzin.length})
                </Text>
                {izinPendingCount > 0 && <View style={styles.izinDot} />}
              </View>
            </Pressable>
          </View>

          {tab === 'rekap' ? (
            <>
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
              <RekapList data={filteredRekap} dendaMap={dendaMap} />
            </>
          ) : (
            <DaftarIzinAsprak sesiId={sesi.id} />
          )}
        </View>
      </ScrollView>

      {/* Footer Kontrol Sesi */}
      <View
        style={[
          styles.footerWrap,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        <View style={{ maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          <KontrolSesi sesi={sesi} />
        </View>
      </View>
    </View>
  );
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
  topTitle: { fontSize: 18, fontWeight: '800', color: PRAKTO.text },
  topSub: { fontSize: 12, color: PRAKTO.sub, fontFamily: PRAKTO.mono, marginTop: 1 },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 22,
    padding: 18,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroTime: { color: '#D1FAE5', fontSize: 12, fontFamily: PRAKTO.mono, fontWeight: '600' },
  heroPctBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroPctText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', fontFamily: PRAKTO.mono },
  heroTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  heroMetricRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 },
  heroBigNum: { fontSize: 32, fontWeight: '800', color: '#FFFFFF' },
  heroBigTotal: { fontSize: 18, fontWeight: '700', color: '#A7F3D0' },
  heroMetricLabel: { fontSize: 13.5, color: '#D1FAE5', fontWeight: '600' },
  heroProgressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
    marginTop: 2,
  },
  heroProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#A7F3D0',
  },
  heroMetaFoot: { fontSize: 12, color: '#D1FAE5', marginTop: 2 },
  detailCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 10,
  },
  infoRow: { gap: 2 },
  infoLabel: { fontSize: 11, fontWeight: '700', color: PRAKTO.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  infoValue: { fontSize: 13.5, fontWeight: '600', color: PRAKTO.text },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: PRAKTO.track,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: { backgroundColor: PRAKTO.primary },
  segmentText: { fontSize: 13, fontWeight: '700', color: PRAKTO.sub },
  segmentTextActive: { color: '#FFFFFF', fontWeight: '800' },
  izinTabRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  izinDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: PRAKTO.amber },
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
  kosongTitle: { fontSize: 16, fontWeight: '800', color: PRAKTO.text },
  backFallbackBtn: {
    backgroundColor: PRAKTO.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  backFallbackText: { color: '#FFFFFF', fontWeight: '700' },
});
