import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { Ikon } from '../../../components/Ikon';
import { SessionCard } from '../../../components/SessionCard';
import { StatCard } from '../../../components/StatCard';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { inisial } from '../../../constants/format';
import { useDaftarIzinAsprak } from '../../../constants/izinStore';
import type { Sesi } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';
import { formatRentangJamWib } from '../../../features/lab-monitoring/utils/wibTime';
import { AsprakClassCard } from '../../../features/practical-session/components/AsprakClassCard';
import { useAsprakClasses } from '../../../features/practical-session/hooks/useAsprakClasses';
import type { AsprakClassSummary } from '../../../features/practical-session/types';

/** Halaman Home Asprak: ringkasan kelas, jadwal, dan sesi yang menjadi tanggung jawabnya (FR-11). */
export default function AsprakDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser('asprak');
  const {
    daftarKelas,
    daftarSesi,
    daftarLabSemua,
    metrik,
    meta,
    loading,
    error,
    belumAdaPenugasan,
    muatUlang,
  } = useAsprakClasses();
  const semuaIzin = useDaftarIzinAsprak(undefined, 'asprak');

  const sesiIdSet = useMemo(() => new Set(daftarSesi.map((s) => s.id)), [daftarSesi]);
  const izinPendingPerSesi = useMemo(() => {
    const map: Record<string, number> = {};
    for (const izin of semuaIzin) {
      if (izin.status !== 'pending' || !sesiIdSet.has(izin.sesiId)) continue;
      map[izin.sesiId] = (map[izin.sesiId] ?? 0) + 1;
    }
    return map;
  }, [semuaIzin, sesiIdSet]);
  const totalIzinPending = useMemo(
    () => Object.values(izinPendingPerSesi).reduce((a, b) => a + b, 0),
    [izinPendingPerSesi]
  );
  const firstPendingSesiId = Object.keys(izinPendingPerSesi)[0];

  const labNamaMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const lab of daftarLabSemua) map[lab.id] = lab.nama;
    return map;
  }, [daftarLabSemua]);

  const heroSesi = daftarSesi[0];
  const sesiAktifDanMendatang = useMemo(
    () => daftarSesi.filter((s) => s.status !== 'ditutup').slice(0, 6),
    [daftarSesi]
  );

  const bukaSesi = useCallback(
    (s: Sesi) => router.push(`/asprak/sesi/${s.id}`),
    [router]
  );
  const bukaKelas = useCallback(
    (_item: AsprakClassSummary) => router.push('/asprak/(tabs)/beranda'),
    [router]
  );
  const bukaSesiId = useCallback(
    (id: string) => router.push(`/asprak/sesi/${id}`),
    [router]
  );

  const header = (
    <View style={styles.inner}>
      <View style={styles.headerRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{inisial(user.nama)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting} numberOfLines={1}>
            Halo, {user.nama}
          </Text>
          <Text style={styles.roleMeta} numberOfLines={1}>
            Asisten Praktikum • {metrik.totalKelas} kelas • {metrik.totalLaboratorium} lab
          </Text>
        </View>
        <Pressable
          onPress={() =>
            firstPendingSesiId
              ? router.push(`/asprak/sesi/${firstPendingSesiId}?tab=izin`)
              : router.push('/asprak/(tabs)/beranda')
          }
          accessibilityRole="button"
          accessibilityLabel="Pengajuan izin menunggu review"
          style={styles.notifBtn}
        >
          <Ikon nama="lonceng" size={19} color={PRAKTO.text} />
          {totalIzinPending > 0 && <View style={styles.notifDot} />}
        </Pressable>
      </View>

      {meta.dariCache && !loading && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            Menampilkan data tersimpan di perangkat. Data akan diperbarui otomatis saat koneksi kembali.
          </Text>
        </View>
      )}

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
              {formatRentangJamWib(heroSesi.waktuMulai, heroSesi.waktuSelesai)}
            </Text>
          </View>
          <Text style={styles.heroTitle}>{heroSesi.nama}</Text>
          <Text style={styles.heroSub}>
            Kelas {heroSesi.kelas} • {labNamaMap[heroSesi.laboratoriumId ?? ''] ?? heroSesi.ruang} •{' '}
            {heroSesi.jumlahPeserta} peserta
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
                Review Izin ({izinPendingPerSesi[heroSesi.id] ?? 0})
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.statsRow}>
        <StatCard label="Kelas" value={metrik.totalKelas} icon="grup" />
        <StatCard label="Praktikan" value={metrik.totalPraktikanTerdaftar} icon="orang" tone="emerald" />
      </View>
      <View style={styles.statsRow}>
        <StatCard label="Sesi dibuka" value={metrik.sesiDibuka} icon="play" tone="green" />
        <StatCard
          label="Izin baru"
          value={totalIzinPending}
          icon="catatan"
          tone="amber"
          onPress={
            firstPendingSesiId
              ? () => router.push(`/asprak/sesi/${firstPendingSesiId}?tab=izin`)
              : undefined
          }
        />
      </View>

      {sesiAktifDanMendatang.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Sesi aktif & mendatang</Text>
            <Pressable onPress={() => router.push('/asprak/(tabs)/beranda')} accessibilityRole="button">
              <Text style={styles.sectionLink}>Lihat jadwal →</Text>
            </Pressable>
          </View>
          <View style={styles.list}>
            {sesiAktifDanMendatang.map((s) => (
              <SessionCard
                key={s.id}
                sesi={s}
                namaLokasi={labNamaMap[s.laboratoriumId ?? '']}
                izinPendingCount={izinPendingPerSesi[s.id] ?? 0}
                tertundaSinkron={meta.tertundaIds.has(s.id)}
                onPress={bukaSesi}
              />
            ))}
          </View>
        </>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Kelas tanggung jawabmu</Text>
      </View>
    </View>
  );

  const kosong = error ? (
    <ErrorState pesan={error} onCoba={muatUlang} />
  ) : loading ? (
    <LoadingState teks="Memuat kelas dan jadwal..." />
  ) : belumAdaPenugasan ? (
    <EmptyState
      ikon="kunci"
      judul="Belum ada penugasan laboratorium"
      deskripsi="Akunmu belum didaftarkan sebagai Asprak pada laboratorium mana pun. Hubungi Aslab untuk menambahkan penugasan."
    />
  ) : (
    <EmptyState
      ikon="kosong"
      judul="Belum ada kelas"
      deskripsi="Kelas akan muncul setelah Aslab mendistribusikan praktikan atau kamu membuat sesi pertama."
    />
  );

  return (
    <FlatList
      data={loading || error ? [] : daftarKelas}
      keyExtractor={(item) => item.key}
      style={{ flex: 1, backgroundColor: PRAKTO.bg }}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 114 },
      ]}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={header}
      ListEmptyComponent={<View style={styles.inner}>{kosong}</View>}
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => (
        <View style={styles.inner}>
          <AsprakClassCard item={item} onPressKelas={bukaKelas} onPressSesiBerikutnya={bukaSesiId} />
        </View>
      )}
    />
  );
}

function Separator() {
  return <View style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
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
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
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
  offlineBanner: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
  },
  offlineText: { fontSize: 12.5, color: PRAKTO.amber, fontWeight: '600', lineHeight: 18 },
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
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  sectionLink: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.primary },
  list: { gap: 10 },
});
