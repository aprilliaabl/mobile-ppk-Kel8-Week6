import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { RekapList } from '../../../components/RekapList';
import { StatusBadge } from '../../../components/StatusBadge';
import { useTagihanSesi } from '../../../constants/dendaStore';
import { formatJamRentang, formatTanggal } from '../../../constants/format';
import { useDaftarIzinAsprak } from '../../../constants/izinStore';
import { getRekapSesi, useRekapSesi } from '../../../constants/sesiStore';
import { useAsprakClasses } from '../../../features/practical-session/hooks/useAsprakClasses';

/** Halaman Rekap Presensi & Statistik Kehadiran untuk Asprak. */
export default function AsprakRiwayat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // FR-11: hanya sesi pada laboratorium/kelas tanggung jawab Asprak.
  const { daftarSesi: sesi } = useAsprakClasses();

  const [tab, setTab] = useState<'sesi' | 'statistik'>('sesi');
  const [selectedId, setSelectedId] = useState<string>('');
  const [cari, setCari] = useState('');

  const sesiAktifAtauPertama = sesi.find((s) => s.status === 'dibuka') ?? sesi[0];
  const sesiDipilih = sesi.find((s) => s.id === selectedId) ?? sesiAktifAtauPertama;

  const rekap = useRekapSesi(sesiDipilih?.id ?? '', 'asprak');
  const izinSesi = useDaftarIzinAsprak(sesiDipilih?.id, 'asprak');
  const tagihanList = useTagihanSesi(sesiDipilih?.id ?? '', !!sesiDipilih?.id);

  const dendaMap = useMemo(() => {
    const map: Record<string, (typeof tagihanList)[number]> = {};
    for (const t of tagihanList) {
      map[t.id] = t;
      if (t.presensiId) map[t.presensiId] = t;
    }
    return map;
  }, [tagihanList]);

  const izinDisetujui = izinSesi.filter((i) => i.status === 'disetujui').length;
  const izinPending = izinSesi.filter((i) => i.status === 'pending').length;
  const belumHadir = sesiDipilih
    ? Math.max(0, sesiDipilih.jumlahPeserta - rekap.length - izinDisetujui)
    : 0;

  const filteredRekap = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return rekap;
    return rekap.filter(
      (r) => r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q),
    );
  }, [cari, rekap]);

  const statistik = useMemo(() => {
    let totalHadir = 0;
    let totalKuota = 0;
    const rows = sesi.map((s) => {
      const hadir = s.id === sesiDipilih?.id ? rekap.length : getRekapSesi(s.id, 'asprak').length;
      const kuota = Math.max(1, s.jumlahPeserta || 1);
      const pct = Math.min(100, Math.round((hadir / kuota) * 100));
      totalHadir += hadir;
      totalKuota += s.jumlahPeserta || 0;
      return { sesi: s, hadir, pct };
    });
    const avgPct = totalKuota > 0 ? Math.min(100, Math.round((totalHadir / totalKuota) * 100)) : 0;
    return { rows, totalHadir, totalKuota, avgPct };
  }, [rekap.length, sesi, sesiDipilih?.id]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: PRAKTO.bg }}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 114 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.inner}>
        <View style={styles.headerBlock}>
          <Text style={styles.title}>Rekap Presensi</Text>
          <Text style={styles.subtitle}>Kehadiran praktikan, izin, dan status denda per sesi</Text>
        </View>

        {/* Segmented Control */}
        <View style={styles.segmentWrap}>
          <Pressable
            onPress={() => setTab('sesi')}
            accessibilityRole="button"
            style={[styles.segmentBtn, tab === 'sesi' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, tab === 'sesi' && styles.segmentTextActive]}>
              Per Sesi
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('statistik')}
            accessibilityRole="button"
            style={[styles.segmentBtn, tab === 'statistik' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, tab === 'statistik' && styles.segmentTextActive]}>
              Statistik
            </Text>
          </Pressable>
        </View>

        {tab === 'sesi' ? (
          sesiDipilih ? (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {sesi.map((s) => {
                  const active = s.id === sesiDipilih.id;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setSelectedId(s.id)}
                      accessibilityRole="button"
                      style={[styles.sesiChip, active && styles.sesiChipActive]}
                    >
                      <Text style={[styles.sesiChipText, active && styles.sesiChipTextActive]}>
                        {s.nama} ({s.kelas})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.summaryCard}>
                <View style={styles.summaryTopRow}>
                  <StatusBadge status={sesiDipilih.status} />
                  <Text style={styles.monoMeta}>
                    {formatTanggal(sesiDipilih.waktuMulai)}
                  </Text>
                </View>
                <Text style={styles.summaryTitle}>
                  {sesiDipilih.nama} • {sesiDipilih.kelas}
                </Text>
                <Text style={styles.summarySub}>
                  {sesiDipilih.ruang} • {formatJamRentang(sesiDipilih.waktuMulai, sesiDipilih.waktuSelesai)}
                </Text>
              </View>

              {/* 3 Stat Tiles */}
              <View style={styles.statsRow}>
                <View style={[styles.statBox, styles.statGreen]}>
                  <Text style={[styles.statLabel, { color: PRAKTO.green }]}>Hadir</Text>
                  <Text style={[styles.statValue, { color: PRAKTO.green }]}>{rekap.length}</Text>
                </View>
                <View style={[styles.statBox, styles.statAmber]}>
                  <Text style={[styles.statLabel, { color: PRAKTO.amber }]}>Izin</Text>
                  <Text style={[styles.statValue, { color: PRAKTO.amber }]}>{izinDisetujui}</Text>
                </View>
                <View style={[styles.statBox, styles.statNeutral]}>
                  <Text style={styles.statLabel}>Belum/Alfa</Text>
                  <Text style={styles.statValue}>{belumHadir}</Text>
                </View>
              </View>

              <Pressable
                onPress={() => router.push(`/asprak/sesi/${sesiDipilih.id}?tab=izin`)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.izinShortcut, pressed && { opacity: 0.85 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.izinShortcutTitle}>
                    Review Pengajuan Izin {izinPending > 0 ? `(${izinPending} menunggu)` : ''}
                  </Text>
                  <Text style={styles.izinShortcutSub}>
                    Kelola persetujuan & penolakan izin praktikan pada sesi ini
                  </Text>
                </View>
                <Ikon nama="panahKanan" size={16} color={PRAKTO.primary} />
              </Pressable>

              <View style={styles.searchWrap}>
                <Ikon nama="cari" size={16} color={PRAKTO.muted} />
                <TextInput
                  value={cari}
                  onChangeText={setCari}
                  placeholder="Cari nama atau NIM mahasiswa..."
                  placeholderTextColor={PRAKTO.muted}
                  style={styles.searchInput}
                />
              </View>

              <RekapList data={filteredRekap} dendaMap={dendaMap} />
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Ikon nama="kosong" size={26} color={PRAKTO.muted} />
              <Text style={styles.emptyText}>Belum ada sesi praktikum untuk direkap.</Text>
            </View>
          )
        ) : (
          <>
            <View style={styles.heroStatCard}>
              <Text style={styles.heroStatBadge}>RATA-RATA KEHADIRAN</Text>
              <Text style={styles.heroStatValue}>{statistik.avgPct}%</Text>
              <Text style={styles.heroStatSub}>
                {statistik.totalHadir} dari {statistik.totalKuota} kapasitas mahasiswa tercatat hadir di {sesi.length} sesi
              </Text>
            </View>

            <View style={{ gap: 10 }}>
              {statistik.rows.map(({ sesi: item, hadir, pct }) => (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(`/asprak/sesi/${item.id}`)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.barCard, pressed && { opacity: 0.85 }]}
                >
                  <View style={styles.barHeader}>
                    <Text style={styles.barTitle} numberOfLines={1}>
                      {item.nama} • {item.kelas}
                    </Text>
                    <Text style={styles.barPct}>{pct}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${pct}%` }]} />
                  </View>
                  <View style={styles.barFooter}>
                    <Text style={styles.barMeta}>{item.ruang}</Text>
                    <Text style={styles.barMetaMono}>
                      {hadir}/{item.jumlahPeserta} hadir
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
  headerBlock: { gap: 2 },
  title: { fontSize: 22, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: PRAKTO.sub },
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
  },
  segmentBtnActive: {
    backgroundColor: PRAKTO.primary,
  },
  segmentText: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.sub },
  segmentTextActive: { color: '#FFFFFF', fontWeight: '800' },
  chipRow: { gap: 8, paddingVertical: 2 },
  sesiChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  sesiChipActive: {
    backgroundColor: PRAKTO.primary,
    borderColor: PRAKTO.primary,
  },
  sesiChipText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.text },
  sesiChipTextActive: { color: '#FFFFFF' },
  summaryCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 5,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  monoMeta: { fontSize: 11.5, fontFamily: PRAKTO.mono, color: PRAKTO.sub },
  summaryTitle: { fontSize: 16.5, fontWeight: '800', color: PRAKTO.text },
  summarySub: { fontSize: 13, color: PRAKTO.sub },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: {
    flex: 1,
    borderRadius: 15,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  statGreen: { backgroundColor: PRAKTO.greenSoft, borderColor: PRAKTO.greenBorder },
  statAmber: { backgroundColor: PRAKTO.amberSoft, borderColor: PRAKTO.amberBorder },
  statNeutral: { backgroundColor: PRAKTO.track, borderColor: PRAKTO.border },
  statLabel: { fontSize: 11.5, fontWeight: '700', color: PRAKTO.sub },
  statValue: { fontSize: 22, fontWeight: '800', color: PRAKTO.text },
  izinShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.emeraldSoft,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
  },
  izinShortcutTitle: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.primary },
  izinShortcutSub: { fontSize: 12, color: PRAKTO.sub, marginTop: 2 },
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
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: PRAKTO.text,
  },
  heroStatCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 20,
    padding: 20,
    gap: 6,
  },
  heroStatBadge: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#A7F3D0',
  },
  heroStatValue: { fontSize: 38, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 },
  heroStatSub: { fontSize: 13, color: '#D1FAE5', lineHeight: 19 },
  barCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 8,
  },
  barHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  barTitle: { flex: 1, fontSize: 14.5, fontWeight: '800', color: PRAKTO.text },
  barPct: { fontSize: 14, fontWeight: '800', color: PRAKTO.primary, fontFamily: PRAKTO.mono },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.track,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: PRAKTO.primary,
  },
  barFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  barMeta: { fontSize: 12, color: PRAKTO.sub },
  barMetaMono: { fontSize: 12, fontFamily: PRAKTO.mono, color: PRAKTO.sub },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  emptyText: { fontSize: 13, color: PRAKTO.sub },
});
