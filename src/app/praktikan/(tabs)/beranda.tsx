import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { useTagihanPraktikan } from '../../../constants/dendaStore';
import { formatJamRentang, formatTanggal, inisial } from '../../../constants/format';
import { cekIzinSesi, useRiwayatIzinPraktikan } from '../../../constants/izinStore';
import {
  cariLaboratoriumSesi,
  useJadwalLaboratorium,
  useLaboratoriumList,
} from '../../../constants/laboratorium';
import { cekSudahPresensi, useRiwayatPraktikan } from '../../../constants/presensiStore';
import { muatUlangSesi, useSesiPraktikan, useSesiStatus } from '../../../constants/sesiStore';
import type { Sesi } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';
import { useRefreshOnFocus } from '../../../hooks/use-refresh-on-focus';

type FilterJadwal = 'semua' | 'dibuka' | 'belum_dibuka' | 'ditutup';

/** Beranda Praktikan bertema Prakto (alabaster + deep emerald hero + jadwal kelas). */
export default function BerandaPraktikan() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const praktikan = useCurrentUser('praktikan');
  const sesiList = useSesiPraktikan(praktikan);
  const statusSesi = useSesiStatus();
  const daftarLab = useLaboratoriumList();
  const jadwalLab = useJadwalLaboratorium(sesiList);
  const riwayat = useRiwayatPraktikan(praktikan.id);
  const izinSaya = useRiwayatIzinPraktikan(praktikan.id);
  const daftarTagihan = useTagihanPraktikan(praktikan.id);
  useRefreshOnFocus();

  const [filter, setFilter] = useState<FilterJadwal>('semua');
  const [labTerbuka, setLabTerbuka] = useState(false);

  const sesiBerjalan = sesiList.filter((s) => s.status !== 'belum_dibuka');
  const hadirDiSesiKelas = sesiBerjalan.filter((s) =>
    cekSudahPresensi(s.id, praktikan.id)
  ).length;
  const persenHadir =
    sesiBerjalan.length > 0
      ? Math.round((hadirDiSesiKelas / sesiBerjalan.length) * 100)
      : 0;

  const sesiDibukaCount = sesiList.filter((s) => s.status === 'dibuka').length;
  const belumTerdaftar = (praktikan.kelasList?.length ?? 0) === 0;

  const totalDendaBelumBayar = daftarTagihan
    .filter((t) => t.status === 'BELUM_DIBAYAR' || t.status === 'FAILED')
    .reduce((acc, curr) => acc + curr.nominal, 0);
  const dendaPendingCount = daftarTagihan.filter((t) => t.status === 'PENDING').length;

  // Sesi fokus untuk kartu hero atas: utamakan sesi dibuka yang belum presensi/izin.
  const sesiUtama: Sesi | undefined = useMemo(() => {
    const belum = sesiList.find(
      (s) =>
        s.status === 'dibuka' &&
        !cekSudahPresensi(s.id, praktikan.id) &&
        !cekIzinSesi(s.id, praktikan.id)
    );
    if (belum) return belum;
    const dibuka = sesiList.find((s) => s.status === 'dibuka');
    if (dibuka) return dibuka;
    return sesiList.find((s) => s.status === 'belum_dibuka') ?? sesiList[0];
  }, [sesiList, praktikan.id]);

  const labUtama = cariLaboratoriumSesi(sesiUtama, daftarLab);
  const utamaSudahHadir = sesiUtama ? !!cekSudahPresensi(sesiUtama.id, praktikan.id) : false;
  const utamaSudahIzin = sesiUtama ? !!cekIzinSesi(sesiUtama.id, praktikan.id) : false;

  const sesiTampil = useMemo(() => {
    const urut = [...sesiList].sort((a, b) => a.waktuMulai.localeCompare(b.waktuMulai));
    if (filter === 'semua') return urut;
    return urut.filter((s) => s.status === filter);
  }, [sesiList, filter]);

  const adaNotifPenting =
    totalDendaBelumBayar > 0 ||
    dendaPendingCount > 0 ||
    sesiList.some(
      (s) =>
        s.status === 'dibuka' &&
        !cekSudahPresensi(s.id, praktikan.id) &&
        !cekIzinSesi(s.id, praktikan.id)
    );

  if (statusSesi.loading && sesiList.length === 0) {
    return (
      <View style={[styles.centerRoot, { backgroundColor: PRAKTO.bg }]}>
        <LoadingState teks="Memuat jadwal praktikum..." />
      </View>
    );
  }

  if (statusSesi.error && sesiList.length === 0) {
    return (
      <View style={[styles.centerRoot, { backgroundColor: PRAKTO.bg }]}>
        <ErrorState pesan={statusSesi.error} onCoba={muatUlangSesi} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 112 },
      ]}
    >
      <View style={styles.inner}>
        {/* Top Bar Sapaan + Notifikasi */}
        <View style={styles.topRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{inisial(praktikan.nama || 'P')}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet} numberOfLines={1}>
              Halo, {praktikan.nama}
            </Text>
            <Text style={styles.greetSub} numberOfLines={1}>
              {praktikan.nim ?? 'NIM belum diisi'} •{' '}
              {praktikan.kelasList?.length
                ? `Kelas ${praktikan.kelasList.join(', ')}`
                : 'Belum ada kelas'}
            </Text>
          </View>
          <Pressable
            onPress={() => router.navigate('/praktikan/riwayat' as never)}
            accessibilityRole="button"
            accessibilityLabel="Lihat riwayat dan tagihan"
            style={({ pressed }) => [styles.bellBtn, pressed && { opacity: 0.8 }]}
          >
            <Ikon nama="lonceng" size={20} color={PRAKTO.text} />
            {adaNotifPenting && <View style={styles.bellDot} />}
          </Pressable>
        </View>

        {statusSesi.dariCache && (
          <View style={styles.cacheBanner}>
            <Text style={styles.cacheText}>
              Menampilkan salinan jadwal offline. Perubahan terbaru akan tersinkronisasi saat online.
            </Text>
          </View>
        )}

        {belumTerdaftar && (
          <View style={styles.warnBox}>
            <Text style={styles.warnTitle}>Belum terdaftar di kelas mana pun</Text>
            <Text style={styles.warnSub}>
              Jadwal muncul setelah aslab memasukkanmu ke laboratorium. Berikan NIM-mu (
              {praktikan.nim ?? 'belum diisi'}) ke aslab.
            </Text>
          </View>
        )}

        {/* Hero Emerald Card */}
        {sesiUtama ? (
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>
                  {utamaSudahHadir
                    ? 'SUDAH PRESENSI'
                    : utamaSudahIzin
                    ? 'IZIN DIAJUKAN'
                    : sesiUtama.status === 'dibuka'
                    ? 'SESI DIBUKA'
                    : sesiUtama.status === 'belum_dibuka'
                    ? 'MENDATANG'
                    : 'SELESAI'}
                </Text>
              </View>
              <Text style={styles.heroTime}>
                {formatJamRentang(sesiUtama.waktuMulai, sesiUtama.waktuSelesai)}
              </Text>
            </View>

            <Text style={styles.heroTitle}>{sesiUtama.nama}</Text>

            <View style={styles.heroLocRow}>
              <Ikon nama="lokasi" size={15} color="rgba(255,255,255,0.85)" />
              <Text style={styles.heroLocText} numberOfLines={1}>
                {labUtama?.nama ?? sesiUtama.ruang} • Radius {labUtama?.radius ?? sesiUtama.radius ?? 25} m
                {labUtama ? ` • Toleransi ${labUtama.gracePeriodMinutes ?? 15} mnt` : ''}
              </Text>
            </View>

            <View style={styles.heroActions}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/praktikan/presensi',
                    params: { sesiId: sesiUtama.id },
                  } as never)
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.heroPrimaryBtn,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Text style={styles.heroPrimaryText}>
                  {utamaSudahHadir ? 'Lihat Presensi' : 'Presensi'}
                </Text>
                <Ikon nama="panahKanan" size={16} color={PRAKTO.primary} />
              </Pressable>

              {!utamaSudahHadir && sesiUtama.status !== 'ditutup' && (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: `/praktikan/sesi/${sesiUtama.id}` as never,
                      params: utamaSudahIzin ? undefined : { bukaIzin: '1' },
                    } as never)
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.heroGhostBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.heroGhostText}>
                    {utamaSudahIzin ? 'Status Izin' : 'Ajukan Izin'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.heroCard}>
            <Text style={styles.heroTitle}>Belum ada sesi praktikum</Text>
            <Text style={styles.heroLocText}>
              Jadwal kelasmu akan tampil otomatis setelah dibuat oleh asprak.
            </Text>
          </View>
        )}

        {/* 2-Column Stat Cards */}
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Sesi kelas</Text>
            <View style={styles.statBottom}>
              <Text style={styles.statNumber}>{sesiList.length}</Text>
              <Text style={styles.statMetaGreen}>{sesiDibukaCount} aktif</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Kehadiran</Text>
            <View style={styles.statBottom}>
              <Text style={styles.statNumber}>{persenHadir}%</Text>
              <Text style={styles.statMetaMuted}>
                {hadirDiSesiKelas}/{sesiBerjalan.length}
              </Text>
            </View>
          </View>
        </View>

        {/* Banner Tagihan Denda (SRS 5 & SRS 6) jika ada tunggakan atau pembayaran pending */}
        {(totalDendaBelumBayar > 0 || dendaPendingCount > 0) && (
          <Pressable
            onPress={() => router.push('/praktikan/pembayaran' as never)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.fineCard, pressed && { opacity: 0.85 }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.fineTitle}>Tagihan Denda Keterlambatan</Text>
              <Text style={styles.fineSub}>
                {totalDendaBelumBayar > 0
                  ? `Belum dibayar: Rp ${totalDendaBelumBayar.toLocaleString('id-ID')}`
                  : `${dendaPendingCount} transaksi menunggu pembayaran`}{' '}
                • Ketuk untuk bayar / riwayat
              </Text>
            </View>
            <Ikon nama="panah" size={16} color={PRAKTO.red} />
          </Pressable>
        )}

        {/* Status per Laboratorium (FR-21, dapat dilipat) */}
        {jadwalLab.length > 0 && (
          <View style={styles.collapseCard}>
            <Pressable
              onPress={() => setLabTerbuka((v) => !v)}
              accessibilityRole="button"
              style={styles.collapseHead}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.collapseTitle}>Status per Laboratorium</Text>
                <Text style={styles.collapseSub}>
                  {jadwalLab.length} lab • berlangsung & berikutnya
                </Text>
              </View>
              <Text style={styles.collapseToggle}>{labTerbuka ? 'Tutup ▲' : 'Lihat ▼'}</Text>
            </Pressable>

            {labTerbuka && (
              <View style={styles.collapseBody}>
                {jadwalLab.map((item) => (
                  <View key={item.laboratorium.id} style={styles.labRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.labRowName}>{item.laboratorium.nama}</Text>
                      <Text style={styles.labRowMeta}>
                        {item.sedangBerlangsung
                          ? `Berlangsung: ${item.sedangBerlangsung.nama} (${item.sedangBerlangsung.kelas})`
                          : 'Sedang kosong'}
                      </Text>
                      {item.berikutnya && (
                        <Text style={styles.labRowNext}>
                          Berikutnya: {item.berikutnya.nama} •{' '}
                          {formatTanggal(item.berikutnya.waktuMulai)}
                        </Text>
                      )}
                    </View>
                    <View
                      style={[
                        styles.labStatusPill,
                        {
                          backgroundColor: item.sedangBerlangsung
                            ? PRAKTO.emeraldSoft
                            : PRAKTO.track,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.labStatusText,
                          {
                            color: item.sedangBerlangsung ? PRAKTO.primary : PRAKTO.sub,
                          },
                        ]}
                      >
                        {item.sedangBerlangsung ? 'AKTIF' : 'IDLE'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Section Jadwal Praktikum */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Jadwal praktikum</Text>
          <Text style={styles.sectionDate}>{formatTanggal(new Date().toISOString())}</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'semua', label: `Semua (${sesiList.length})` },
              { key: 'dibuka', label: 'Dibuka' },
              { key: 'belum_dibuka', label: 'Mendatang' },
              { key: 'ditutup', label: 'Selesai' },
            ] as const
          ).map((f) => {
            const aktif = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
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

        {sesiTampil.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Tidak ada jadwal pada filter ini</Text>
            <Text style={styles.emptySub}>
              Coba pilih filter &quot;Semua&quot; untuk melihat seluruh jadwal praktikum kelasmu.
            </Text>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {sesiTampil.map((s) => {
              const hadir = !!cekSudahPresensi(s.id, praktikan.id);
              const izin = cekIzinSesi(s.id, praktikan.id);
              const pill =
                s.status === 'dibuka'
                  ? { label: 'DIBUKA', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary }
                  : s.status === 'belum_dibuka'
                  ? { label: 'MENDATANG', bg: PRAKTO.track, fg: PRAKTO.sub }
                  : { label: 'SELESAI', bg: PRAKTO.redSoft, fg: PRAKTO.red };

              return (
                <Pressable
                  key={s.id}
                  onPress={() => router.push(`/praktikan/sesi/${s.id}` as never)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.sessionCard, pressed && { opacity: 0.85 }]}
                >
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={styles.sessionTop}>
                      <Text style={styles.sessionTime}>
                        {formatJamRentang(s.waktuMulai, s.waktuSelesai)}
                      </Text>
                      <View style={[styles.sessionPill, { backgroundColor: pill.bg }]}>
                        <Text style={[styles.sessionPillText, { color: pill.fg }]}>
                          {pill.label}
                        </Text>
                      </View>
                      {hadir && (
                        <View style={[styles.sessionPill, { backgroundColor: PRAKTO.emeraldSoft }]}>
                          <Text style={[styles.sessionPillText, { color: PRAKTO.primary }]}>
                            HADIR
                          </Text>
                        </View>
                      )}
                      {!hadir && izin && (
                        <View style={[styles.sessionPill, { backgroundColor: PRAKTO.amberSoft }]}>
                          <Text style={[styles.sessionPillText, { color: PRAKTO.amber }]}>
                            IZIN ({izin.status.toUpperCase()})
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.sessionName}>{s.nama}</Text>
                    <Text style={styles.sessionMeta}>
                      {s.ruang} • Kelas {s.kelas} • {formatTanggal(s.waktuMulai)}
                    </Text>
                  </View>
                  <Ikon nama="panah" size={16} color={PRAKTO.muted} />
                </Pressable>
              );
            })}
          </View>
        )}

        <Text style={styles.izinCountFoot}>
          Total pengajuan izin tercatat: {izinSaya.length} • Total kehadiran: {riwayat.length}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  centerRoot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: PRAKTO.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  greet: { fontSize: 17.5, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.2 },
  greetSub: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 1 },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PRAKTO.red,
    borderWidth: 1.5,
    borderColor: PRAKTO.card,
  },
  cacheBanner: {
    backgroundColor: PRAKTO.amberSoft,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
  },
  cacheText: { fontSize: 12, color: PRAKTO.amber, fontWeight: '600', lineHeight: 17 },
  warnBox: {
    backgroundColor: PRAKTO.amberSoft,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
    gap: 3,
  },
  warnTitle: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.amber },
  warnSub: { fontSize: 12.5, color: '#6E4110', lineHeight: 18 },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 24,
    padding: 20,
    gap: 10,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 5,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroTime: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: PRAKTO.mono,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  heroLocRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroLocText: {
    flex: 1,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.86)',
    fontWeight: '500',
  },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  heroPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  heroPrimaryText: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.primary },
  heroGhostBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  heroGhostText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
  statGrid: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 12,
  },
  statLabel: { fontSize: 13, color: PRAKTO.sub, fontWeight: '600' },
  statBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  statNumber: { fontSize: 30, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.5 },
  statMetaGreen: {
    fontSize: 12.5,
    fontWeight: '700',
    color: PRAKTO.primary,
    fontFamily: PRAKTO.mono,
    marginBottom: 4,
  },
  statMetaMuted: {
    fontSize: 12.5,
    fontWeight: '700',
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
    marginBottom: 4,
  },
  fineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.redSoft,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
  },
  fineTitle: { fontSize: 13.5, fontWeight: '800', color: '#B91C1C' },
  fineSub: { fontSize: 12, color: '#991B1B', marginTop: 1 },
  collapseCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 10,
  },
  collapseHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  collapseTitle: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.text },
  collapseSub: { fontSize: 12, color: PRAKTO.sub, marginTop: 1 },
  collapseToggle: { fontSize: 12, fontWeight: '800', color: PRAKTO.primary },
  collapseBody: { gap: 8, paddingTop: 4 },
  labRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  labRowName: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.text },
  labRowMeta: { fontSize: 12, color: PRAKTO.sub },
  labRowNext: { fontSize: 11.5, color: PRAKTO.primary, fontWeight: '600' },
  labStatusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  labStatusText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  sectionDate: { fontSize: 12.5, color: PRAKTO.sub, fontFamily: PRAKTO.mono },
  filterRow: { gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  filterChipActive: {
    backgroundColor: PRAKTO.primary,
    borderColor: PRAKTO.primary,
  },
  filterText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.sub },
  filterTextActive: { color: '#FFFFFF' },
  listWrap: { gap: 10 },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  sessionTime: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
  },
  sessionPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  sessionPillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  sessionName: { fontSize: 16, fontWeight: '800', color: PRAKTO.text },
  sessionMeta: { fontSize: 12.5, color: PRAKTO.sub },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: PRAKTO.text },
  emptySub: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center', lineHeight: 18 },
  izinCountFoot: {
    fontSize: 12,
    color: PRAKTO.muted,
    textAlign: 'center',
    marginTop: 4,
  },
});
