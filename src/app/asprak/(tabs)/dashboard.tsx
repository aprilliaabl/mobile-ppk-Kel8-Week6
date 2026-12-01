import { useRouter } from 'expo-router';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { formatJamRentang, formatTanggal, inisial } from '../../../constants/format';
import { useDaftarIzinAsprak } from '../../../constants/izinStore';
import { getRekapSesi, useRekapSesi, useSesiList } from '../../../constants/sesiStore';
import { useCurrentUser } from '../../../hooks/use-current-user';

function pillSesi(status: string) {
  if (status === 'dibuka') {
    return { label: 'DIBUKA', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary, border: PRAKTO.greenBorder };
  }
  if (status === 'ditutup') {
    return { label: 'SELESAI', bg: PRAKTO.track, fg: PRAKTO.sub, border: PRAKTO.border };
  }
  return { label: 'MENDATANG', bg: PRAKTO.greenSoft, fg: PRAKTO.green, border: PRAKTO.greenBorder };
}

/** Halaman Home Asprak bergaya Prakto. */
export default function AsprakDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser('asprak');
  const sesi = useSesiList();
  const semuaIzin = useDaftarIzinAsprak(undefined, 'asprak');

  const dibuka = sesi.filter((s) => s.status === 'dibuka');
  const belumDibuka = sesi.filter((s) => s.status === 'belum_dibuka');
  const heroSesi = dibuka[0] ?? belumDibuka[0] ?? sesi[0];

  const rekapHero = useRekapSesi(heroSesi?.id ?? '', 'asprak');
  const izinPending = semuaIzin.filter((i) => i.status === 'pending');
  const pendingHeroCount = heroSesi
    ? izinPending.filter((i) => i.sesiId === heroSesi.id).length
    : 0;
  const firstPendingSesiId = izinPending[0]?.sesiId ?? heroSesi?.id;

  const urutSesi = [...sesi].sort((a, b) => {
    const rank = (st: string) => (st === 'dibuka' ? 0 : st === 'belum_dibuka' ? 1 : 2);
    const diff = rank(a.status) - rank(b.status);
    if (diff !== 0) return diff;
    return new Date(b.waktuMulai).getTime() - new Date(a.waktuMulai).getTime();
  });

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
        {/* Header greeting */}
        <View style={styles.headerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{inisial(user.nama)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting} numberOfLines={1}>
              Halo, {user.nama}
            </Text>
            <Text style={styles.roleMeta} numberOfLines={1}>
              Asisten Praktikum • Informatika
            </Text>
          </View>
          <Pressable
            onPress={() => {
              if (firstPendingSesiId) {
                router.push(`/asprak/sesi/${firstPendingSesiId}?tab=izin`);
              } else {
                router.push('/asprak/(tabs)/beranda');
              }
            }}
            accessibilityRole="button"
            style={styles.notifBtn}
          >
            <Ikon nama="lonceng" size={19} color={PRAKTO.text} />
            {izinPending.length > 0 && <View style={styles.notifDot} />}
          </Pressable>
        </View>

        {/* Emerald Hero Card */}
        {heroSesi ? (
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>
                  {heroSesi.status === 'dibuka'
                    ? 'SESI AKTIF'
                    : heroSesi.status === 'belum_dibuka'
                      ? 'SESI BERIKUTNYA'
                      : 'SESI TERAKHIR'}
                </Text>
              </View>
              <Text style={styles.heroTime}>
                {formatJamRentang(heroSesi.waktuMulai, heroSesi.waktuSelesai)}
              </Text>
            </View>

            <Text style={styles.heroTitle}>{heroSesi.nama}</Text>
            <Text style={styles.heroSub}>
              {heroSesi.kelas} • {heroSesi.ruang} • {rekapHero.length}/{heroSesi.jumlahPeserta} hadir
            </Text>

            <View style={styles.heroActions}>
              <Pressable
                onPress={() => router.push(`/asprak/sesi/${heroSesi.id}`)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.heroBtnPrimary, pressed && { opacity: 0.9 }]}
              >
                <Text style={styles.heroBtnPrimaryText}>Kontrol Sesi</Text>
                <Ikon nama="panahKanan" size={15} color={PRAKTO.primary} />
              </Pressable>
              <Pressable
                onPress={() => router.push(`/asprak/sesi/${heroSesi.id}?tab=izin`)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.heroBtnSecondary, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.heroBtnSecondaryText}>
                  Review Izin ({pendingHeroCount || izinPending.length})
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>SIAP MENGAJAR</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>Belum ada sesi terjadwal</Text>
            <Text style={styles.heroSub}>
              Buat jadwal sesi praktikum baru di tab Jadwal untuk mulai membuka presensi mahasiswa.
            </Text>
            <Pressable
              onPress={() => router.push('/asprak/(tabs)/beranda')}
              accessibilityRole="button"
              style={styles.heroBtnPrimary}
            >
              <Text style={styles.heroBtnPrimaryText}>Buat Sesi Baru</Text>
              <Ikon nama="panahKanan" size={15} color={PRAKTO.primary} />
            </Pressable>
          </View>
        )}

        {/* 3-Column Stat Row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total sesi</Text>
            <Text style={styles.statValue}>{sesi.length}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Dibuka</Text>
            <Text style={[styles.statValue, { color: PRAKTO.primary }]}>{dibuka.length}</Text>
          </View>
          <Pressable
            onPress={() => {
              if (firstPendingSesiId) {
                router.push(`/asprak/sesi/${firstPendingSesiId}?tab=izin`);
              }
            }}
            accessibilityRole="button"
            style={[styles.statCard, styles.statCardCream]}
          >
            <Text style={[styles.statLabel, { color: PRAKTO.amber }]}>Izin baru</Text>
            <Text style={[styles.statValue, { color: PRAKTO.amber }]}>{izinPending.length}</Text>
          </Pressable>
        </View>

        {/* Session List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daftar sesi</Text>
          <Pressable onPress={() => router.push('/asprak/(tabs)/beranda')} accessibilityRole="button">
            <Text style={styles.sectionLink}>Lihat jadwal →</Text>
          </Pressable>
        </View>

        {urutSesi.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ikon nama="kosong" size={26} color={PRAKTO.muted} />
            <Text style={styles.emptyText}>Belum ada sesi praktikum tersimpan.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {urutSesi.map((s) => {
              const pill = pillSesi(s.status);
              const hadirCount = s.id === heroSesi?.id ? rekapHero.length : getRekapSesi(s.id, 'asprak').length;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => router.push(`/asprak/sesi/${s.id}`)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.sesiCard, pressed && { opacity: 0.85 }]}
                >
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={styles.sesiTopRow}>
                      <View style={[styles.statusPill, { backgroundColor: pill.bg, borderColor: pill.border }]}>
                        <Text style={[styles.statusPillText, { color: pill.fg }]}>{pill.label}</Text>
                      </View>
                      <Text style={styles.hadirMono}>
                        {hadirCount}/{s.jumlahPeserta} hadir
                      </Text>
                    </View>
                    <Text style={styles.sesiTitle} numberOfLines={1}>
                      {s.nama} • {s.kelas}
                    </Text>
                    <Text style={styles.sesiMeta} numberOfLines={1}>
                      {s.ruang} • {formatTanggal(s.waktuMulai)} • {formatJamRentang(s.waktuMulai, s.waktuSelesai)}
                    </Text>
                  </View>
                  <Ikon nama="panah" size={18} color={PRAKTO.muted} />
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 16 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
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
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PRAKTO.red,
    borderWidth: 1.5,
    borderColor: PRAKTO.card,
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
  heroTime: { color: '#D1FAE5', fontSize: 12, fontFamily: PRAKTO.mono, fontWeight: '600' },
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
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 6,
  },
  statCardCream: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
  },
  statLabel: { fontSize: 12, fontWeight: '600', color: PRAKTO.sub },
  statValue: { fontSize: 24, fontWeight: '800', color: PRAKTO.text },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  sectionLink: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.primary },
  list: { gap: 10 },
  sesiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  sesiTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  hadirMono: { fontSize: 12, color: PRAKTO.sub, fontFamily: PRAKTO.mono },
  sesiTitle: { fontSize: 15, fontWeight: '800', color: PRAKTO.text },
  sesiMeta: { fontSize: 12.5, color: PRAKTO.sub },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  emptyText: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center' },
});
