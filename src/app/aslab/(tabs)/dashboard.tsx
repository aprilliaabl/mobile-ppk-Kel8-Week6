
import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { Ikon, type NamaIkon } from '../../../components/Ikon';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { StatCard } from '../../../components/StatCard';
import { inisial } from '../../../constants/format';
import { DashboardActivityFilterSection } from '../../../features/activity-history/components/DashboardActivityFilterSection';
import { DashboardFinancialPreview } from '../../../features/financial-monitoring/components/DashboardFinancialPreview';
import { ScheduleDashboardPreview } from '../../../features/schedule-monitoring/components/ScheduleDashboardPreview';
import { LabOverviewCard } from '../../../features/lab-monitoring/components/LabOverviewCard';
import { useLabOverview } from '../../../features/lab-monitoring/hooks/useLabOverview';
import type { LabActivityItem } from '../../../features/lab-monitoring/types';
import { useCurrentUser } from '../../../hooks/use-current-user';

const keyExtractorLab = (item: LabActivityItem): string =>
  item.laboratorium.id;

/** Halaman Home Aslab (FR-07): menampilkan jumlah lab, jumlah praktikan unik, dan status kegiatan tiap laboratorium. */
export default function AslabDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser('aslab');

  const {
    overview,
    acuanSekarang,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  } = useLabOverview();

  const daftarTampil = loading || error ? [] : overview.daftarStatusLab;

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<LabActivityItem>) => (
      <LabOverviewCard item={item} acuanSekarang={acuanSekarang} />
    ),
    [acuanSekarang]
  );

  return (
    <FlatList
      data={daftarTampil}
      keyExtractor={keyExtractorLab}
      renderItem={renderItem}
      style={styles.screen}
      contentContainerStyle={[
        styles.listContent,
        {
          paddingTop: insets.top + 14,
          paddingBottom: insets.bottom + 114,
        },
      ]}
      ItemSeparatorComponent={PemisahKartu}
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
          {/* Header Sapaan Aslab */}
          <View style={styles.headerRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {inisial(user.nama || 'Aslab')}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.greeting} numberOfLines={1}>
                Halo, {user.nama || 'Aslab'}
              </Text>
              <Text style={styles.roleMeta} numberOfLines={1}>
                Asisten Laboratorium • Informatika
              </Text>
            </View>

            <Pressable
              onPress={() => router.push('/aslab/(tabs)/peta')}
              accessibilityRole="button"
              accessibilityLabel="Buka peta laboratorium"
              style={styles.mapBtn}
            >
              <Ikon nama="peta" size={18} color={PRAKTO.primary} />
            </Pressable>
          </View>

          {/* Hero Overview Laboratorium */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>
                  LABORATORY OVERVIEW
                </Text>
              </View>

              <Text style={styles.heroMono}>
                {loading ? 'Memuat...' : `${overview.jumlahLabAktif} lab aktif`}
              </Text>
            </View>

            <Text style={styles.heroTitle}>
              {loading
                ? 'Memuat Laboratorium...'
                : `${overview.totalLaboratorium} Laboratorium Terdaftar`}
            </Text>

            <Text style={styles.heroSub}>
              {loading
                ? 'Menyinkronkan jumlah praktikan dan status ruang laboratorium...'
                : `${overview.totalPraktikanUnik} praktikan unik • ${overview.jumlahLabAktif} sedang digunakan • ${overview.totalSesiSelesai} sesi selesai`}
            </Text>

            <View style={styles.heroActions}>
              <Pressable
                onPress={() =>
                  router.push('/aslab/(tabs)/kelola?tab=lab')
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.heroBtnPrimary,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Text style={styles.heroBtnPrimaryText}>Kelola Lab</Text>
                <Ikon
                  nama="panahKanan"
                  size={15}
                  color={PRAKTO.primary}
                />
              </Pressable>

              <Pressable
                onPress={() =>
                  router.push('/aslab/(tabs)/kelola?tab=distribusi')
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.heroBtnSecondary,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={styles.heroBtnSecondaryText}>
                  Anggota & CSV
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Ringkasan Statistik FR-07 */}
          <View style={styles.twoColRow}>
            <StatCard
              label="Jumlah Praktikan"
              value={loading ? '—' : overview.totalPraktikanUnik}
              subtitle="Akun praktikan unik terdaftar di lab"
              icon="grup"
              tone="emerald"
            />

            <StatCard
              label="Status Ruang Lab"
              value={
                loading
                  ? '—'
                  : `${overview.jumlahLabAktif}/${overview.totalLaboratorium}`
              }
              subtitle={
                loading
                  ? 'Memeriksa kegiatan...'
                  : `${overview.jumlahLabTerjadwal} terjadwal • ${overview.jumlahLabTersedia} tersedia`
              }
              icon="lab"
              tone={overview.jumlahLabAktif > 0 ? 'green' : 'default'}
            />
          </View>

          {/* Pemantauan Jadwal FR-08 */}
          <ScheduleDashboardPreview />

          {/* Filter Kegiatan Hari/Minggu/Bulan & Riwayat Kegiatan FR-09 */}
          <DashboardActivityFilterSection />

          {/* Ringkasan & Riwayat Keuangan Denda Terverifikasi FR-10 */}
          <DashboardFinancialPreview />

          {/* Judul Daftar Status Kegiatan Laboratorium */}
          <View style={styles.sectionHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>
                Status Kegiatan Laboratorium
              </Text>
              <Text style={styles.sectionSub}>
                Pemantauan aktivitas praktikum setiap laboratorium dalam WIB
              </Text>
            </View>

            {!loading && !error && (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
                  {overview.totalLaboratorium} Lab
                </Text>
              </View>
            )}
          </View>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.stateCard}>
          {error ? (
            <ErrorState pesan={error} onCoba={muatUlang} />
          ) : loading ? (
            <LoadingState
              teks="Memuat ringkasan dan status kegiatan laboratorium..."
            />
          ) : (
            <EmptyState
              ikon="lab"
              judul="Belum ada laboratorium terdaftar"
              deskripsi="Tambahkan laboratorium baru atau impor melalui CSV di menu Kelola untuk menampilkan status kegiatan."
            />
          )}
        </View>
      }
      ListFooterComponent={
        <View style={styles.footerBlock}>
          <Text style={styles.sectionTitle}>
            Administrasi Laboratorium
          </Text>

          <View style={styles.menuCard}>
            <MenuRow
              ikon="jadwal"
              judul="Jadwal & Lokasi Praktikum"
              sub="Pantau sesi berlangsung, akan datang, ruang lab, & waktu WIB"
              onPress={() => router.push('/aslab/jadwal' as never)}
            />

            <View style={styles.divider} />

            <MenuRow
              ikon="riwayat"
              judul="Filter & Riwayat Kegiatan"
              sub="Saring aktivitas harian, mingguan, bulanan, & log sesi selesai"
              onPress={() => router.push('/aslab/riwayat' as never)}
            />

            <View style={styles.divider} />

            <MenuRow
              ikon="pembayaran"
              judul="Catatan Denda & Keuangan"
              sub="Lihat praktikan terkena denda, sesi, laboratorium, & rekap lunas"
              onPress={() =>
                router.push('/aslab/(tabs)/kelola?tab=denda' as never)
              }
            />

            <View style={styles.divider} />

            <MenuRow
              ikon="lokasi"
              judul="Lokasi & Geofence Lab"
              sub="Atur koordinat peta, radius meter, & grace period"
              onPress={() =>
                router.push('/aslab/(tabs)/kelola?tab=lab')
              }
            />

            <View style={styles.divider} />

            <MenuRow
              ikon="grup"
              judul="Anggota & Impor CSV"
              sub="Distribusi kelas IF-, data praktikan, dan asprak"
              onPress={() =>
                router.push('/aslab/(tabs)/kelola?tab=distribusi')
              }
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
      }
    />
  );
}

function PemisahKartu() {
  return <View style={styles.separator} />;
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
      style={({ pressed }) => [
        styles.menuRow,
        pressed && { backgroundColor: PRAKTO.track },
      ]}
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
  screen: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
  },
  listContent: {
    paddingHorizontal: 18,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    flexGrow: 1,
  },
  headerBlock: {
    gap: 16,
    marginBottom: 12,
  },
  footerBlock: {
    gap: 12,
    marginTop: 20,
  },
  separator: {
    height: 10,
  },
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
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  greeting: {
    fontSize: 18,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.2,
  },
  roleMeta: {
    fontSize: 12.5,
    color: PRAKTO.sub,
    marginTop: 1,
  },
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
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroMono: {
    color: '#D1FAE5',
    fontSize: 12,
    fontFamily: PRAKTO.mono,
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    letterSpacing: -0.3,
  },
  heroSub: {
    fontSize: 13,
    color: '#D1FAE5',
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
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
  heroBtnPrimaryText: {
    color: PRAKTO.primary,
    fontSize: 13.5,
    fontWeight: '800',
  },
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
  heroBtnSecondaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  sectionSub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 2,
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
    fontSize: 12,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  stateCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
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
  menuTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  menuSub: {
    fontSize: 12,
    color: PRAKTO.sub,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    backgroundColor: PRAKTO.border,
  },
});