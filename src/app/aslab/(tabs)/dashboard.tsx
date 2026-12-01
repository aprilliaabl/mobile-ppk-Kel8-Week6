import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon, type NamaIkon } from '../../../components/Ikon';
import { useSemuaTagihan } from '../../../constants/dendaStore';
import { inisial } from '../../../constants/format';
import { useLaboratoriumList } from '../../../constants/laboratoriumStore';
import { useSesiList } from '../../../constants/sesiStore';
import { DashboardActivityFilterSection } from '../../../features/activity-history/components/DashboardActivityFilterSection';
import { useSemuaAnggota } from '../../../hooks/use-anggota';
import { useCurrentUser } from '../../../hooks/use-current-user';

function rupiahRingkas(nominal: number): string {
  if (nominal >= 1_000_000) {
    return `Rp${(nominal / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt`;
  }
  return `Rp${nominal.toLocaleString('id-ID')}`;
}

/** Halaman Home Aslab bergaya editorial Prakto dengan metrik master lab, anggota, sesi, & ringkasan denda. */
export default function AslabDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser('aslab');
  const labList = useLaboratoriumList();
  const sesiList = useSesiList();
  const { anggota } = useSemuaAnggota();
  const tagihanList = useSemuaTagihan();

  const stats = useMemo(() => {
    const praktikanIds = new Set<string>();
    const asprakIds = new Set<string>();
    for (const a of anggota) {
      if (a.role === 'praktikan') praktikanIds.add(a.userId || a.nim || a.id);
      if (a.role === 'asprak') asprakIds.add(a.userId || a.nim || a.id);
    }

    const sesiDibuka = sesiList.filter((s) => s.status === 'dibuka').length;
    const sesiSelesai = sesiList.filter((s) => s.status === 'ditutup').length;

    let dendaTerbayar = 0;
    let dendaMenunggu = 0;
    let tagihanAktifCount = 0;
    for (const t of tagihanList) {
      if (t.status === 'LUNAS') {
        dendaTerbayar += t.nominal || 0;
      } else if (t.status === 'BELUM_DIBAYAR' || t.status === 'PENDING' || t.status === 'FAILED') {
        dendaMenunggu += t.nominal || 0;
        tagihanAktifCount += 1;
      }
    }

    return {
      totalLab: labList.length,
      totalPraktikan: praktikanIds.size,
      totalAsprak: asprakIds.size,
      totalSesi: sesiList.length,
      sesiDibuka,
      sesiSelesai,
      dendaTerbayar,
      dendaMenunggu,
      tagihanAktifCount,
    };
  }, [anggota, labList.length, sesiList, tagihanList]);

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
        {/* Header Greeting */}
        <View style={styles.headerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{inisial(user.nama)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting} numberOfLines={1}>
              Halo, {user.nama}
            </Text>
            <Text style={styles.roleMeta} numberOfLines={1}>
              Asisten Laboratorium • Informatika
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/aslab/(tabs)/peta')}
            accessibilityRole="button"
            style={styles.mapBtn}
          >
            <Ikon nama="peta" size={18} color={PRAKTO.primary} />
          </Pressable>
        </View>

        {/* Emerald Master Data Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>MASTER DATA LAB</Text>
            </View>
            <Text style={styles.heroMono}>{stats.sesiDibuka} sesi aktif</Text>
          </View>

          <Text style={styles.heroTitle}>{stats.totalLab} Laboratorium Terdaftar</Text>
          <Text style={styles.heroSub}>
            {stats.totalPraktikan} praktikan • {stats.totalAsprak} asprak • {stats.totalSesi} sesi tercatat
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push('/aslab/(tabs)/kelola?tab=lab')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.heroBtnPrimary, pressed && { opacity: 0.9 }]}
            >
              <Text style={styles.heroBtnPrimaryText}>Kelola Lab</Text>
              <Ikon nama="panahKanan" size={15} color={PRAKTO.primary} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/aslab/(tabs)/kelola?tab=distribusi')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.heroBtnSecondary, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.heroBtnSecondaryText}>Anggota & CSV</Text>
            </Pressable>
          </View>
        </View>

        {/* 2-Column Overview: Aktivitas Sesi & Keuangan Denda */}
        <View style={styles.twoColRow}>
          <View style={styles.overviewCard}>
            <Text style={styles.overviewLabel}>AKTIVITAS SESI</Text>
            <Text style={styles.overviewBig}>{stats.totalSesi}</Text>
            <Text style={styles.overviewSub}>
              {stats.sesiDibuka} dibuka • {stats.sesiSelesai} selesai
            </Text>
          </View>

          <View style={[styles.overviewCard, styles.overviewCream]}>
            <Text style={[styles.overviewLabel, { color: PRAKTO.amber }]}>DENDA TERCATAT</Text>
            <Text style={[styles.overviewBig, { color: PRAKTO.amber }]}>
              {rupiahRingkas(stats.dendaTerbayar)}
            </Text>
            <Text style={[styles.overviewSub, { color: PRAKTO.amber }]}>
              {stats.tagihanAktifCount} belum lunas ({rupiahRingkas(stats.dendaMenunggu)})
            </Text>
          </View>
        </View>

        {/* Filter Kegiatan Hari/Minggu/Bulan & Riwayat Kegiatan (FR-09) */}
        <DashboardActivityFilterSection />

        {/* Grouped Menu Administrasi */}
        <Text style={styles.sectionTitle}>Administrasi Laboratorium</Text>
        <View style={styles.menuCard}>
          <MenuRow
            ikon="riwayat"
            judul="Filter & Riwayat Kegiatan"
            sub="Saring aktivitas harian, mingguan, bulanan, & log sesi selesai"
            onPress={() => router.push('/aslab/riwayat' as never)}
          />
          <View style={styles.divider} />
          <MenuRow
            ikon="lokasi"
            judul="Lokasi & Geofence Lab"
            sub="Atur koordinat peta, radius meter, & grace period"
            onPress={() => router.push('/aslab/(tabs)/kelola?tab=lab')}
          />
          <View style={styles.divider} />
          <MenuRow
            ikon="grup"
            judul="Anggota & Impor CSV"
            sub="Distribusi kelas IF-, data praktikan, dan asprak"
            onPress={() => router.push('/aslab/(tabs)/kelola?tab=distribusi')}
          />
          <View style={styles.divider} />
          <MenuRow
            ikon="peta"
            judul="Peta Geofence Kampus"
            sub="Pantau sebaran marker lab & jarak posisi saat ini"
            onPress={() => router.push('/aslab/(tabs)/peta')}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function MenuRow({
  ikon,
  judul,
  sub,
  onPress,
}: {
  ikon: NamaIkon;
  judul: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: PRAKTO.track }]}
    >
      <View style={styles.menuIconWrap}>
        <Ikon nama={ikon} size={18} color={PRAKTO.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.menuTitle}>{judul}</Text>
        <Text style={styles.menuSub}>{sub}</Text>
      </View>
      <Ikon nama="panah" size={17} color={PRAKTO.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: PRAKTO.primary },
  greeting: { fontSize: 18, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.2 },
  roleMeta: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 1 },
  mapBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  heroMono: { color: '#D1FAE5', fontSize: 12, fontFamily: PRAKTO.mono, fontWeight: '600' },
  heroTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF', marginTop: 2, letterSpacing: -0.3 },
  heroSub: { fontSize: 13, color: '#D1FAE5', lineHeight: 19 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  heroBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  heroBtnPrimaryText: { color: PRAKTO.primary, fontSize: 13.5, fontWeight: '800' },
  heroBtnSecondary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  heroBtnSecondaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  twoColRow: { flexDirection: 'row', gap: 10 },
  overviewCard: {
    flex: 1,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 6,
  },
  overviewCream: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
  },
  overviewLabel: { fontSize: 10.5, fontWeight: '800', color: PRAKTO.muted, letterSpacing: 0.5 },
  overviewBig: { fontSize: 24, fontWeight: '800', color: PRAKTO.text },
  overviewSub: { fontSize: 12, color: PRAKTO.sub, lineHeight: 17 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text, marginTop: 2 },
  menuCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.text },
  menuSub: { fontSize: 12, color: PRAKTO.sub, lineHeight: 17 },
  divider: { height: 1, backgroundColor: PRAKTO.border },
});
