import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRAKTO, PRAKTO_LOGO } from '../components/AuthShell';
import { Ikon } from '../components/Ikon';
import { inisial } from '../constants/format';
import { useAuth, type UserRole } from '../contexts/AuthContext';

const DESKRIPSI: Record<UserRole, { judul: string; teks: string }> = {
  aslab: {
    judul: 'Aslab',
    teks: 'Kelola data laboratorium, konfigurasi radius & grace period, distribusi anggota, dan bulk import.',
  },
  asprak: {
    judul: 'Asprak',
    teks: 'Kelola sesi praktikum yang menjadi tanggung jawabmu, presensi, dan pengajuan izin.',
  },
  praktikan: {
    judul: 'Praktikan',
    teks: 'Lihat jadwal, presensi di lokasi laboratorium, ajukan izin, dan pantau riwayat serta denda.',
  },
};

/** Pintu masuk aplikasi: Splash Prakto, redirect ke login, atau pemilih peran untuk akun multi-role. */
export default function Index() {
  const insets = useSafeAreaInsets();
  const { currentUser, loading, activeRole, setActiveRole, logout } = useAuth();

  if (loading) {
    return (
      <View
        style={[
          styles.splashRoot,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 36 },
        ]}
      >
        <StatusBar style="dark" />
        <View style={styles.splashCenter}>
          <View style={styles.splashLogoOuter}>
            <View style={styles.splashLogoInner}>
              <Image source={PRAKTO_LOGO} style={styles.splashLogoImg} resizeMode="cover" />
            </View>
          </View>
          <Text style={styles.splashBrand}>Prakto</Text>
          <Text style={styles.splashTagline}>
            Sistem Pengelolaan dan Monitoring Praktikum Laboratorium
          </Text>
        </View>

        <View style={styles.splashBottom}>
          <View style={styles.progressTrack}>
            <View style={styles.progressFill} />
          </View>
          <Text style={styles.progressText}>Memeriksa sesi kampus...</Text>
        </View>
      </View>
    );
  }

  if (currentUser && activeRole) {
    return (
      <Redirect
        href={
          (activeRole === 'aslab'
            ? '/aslab/dashboard'
            : activeRole === 'asprak'
            ? '/asprak/dashboard'
            : '/praktikan/beranda') as never
        }
      />
    );
  }

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: PRAKTO.bg }}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 },
      ]}
    >
      <StatusBar style="dark" />
      <View style={styles.inner}>
        <View style={styles.brandRow}>
          <View style={styles.headerLogo}>
            <Image source={PRAKTO_LOGO} style={styles.splashLogoImg} resizeMode="cover" />
          </View>
          <View>
            <Text style={styles.headerBrand}>Prakto</Text>
            <Text style={styles.headerSub}>Pilih Peran Aktif</Text>
          </View>
        </View>

        <View style={styles.salam}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{inisial(currentUser.nama)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.nama}>Halo, {currentUser.nama}</Text>
            <Text style={styles.desc}>
              Akunmu memiliki lebih dari satu peran. Pilih peran untuk sesi ini.
            </Text>
          </View>
        </View>

        {currentUser.roles.map((r) => (
          <Pressable
            key={r}
            onPress={() => setActiveRole(r)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.roleCard, pressed && { opacity: 0.88 }]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.roleTitle}>Masuk sebagai {DESKRIPSI[r].judul}</Text>
              <Text style={styles.desc}>{DESKRIPSI[r].teks}</Text>
            </View>
            <View style={styles.roleArrow}>
              <Ikon nama="panahKanan" size={18} color={PRAKTO.primary} />
            </View>
          </Pressable>
        ))}

        <Pressable
          onPress={() => void logout()}
          accessibilityRole="button"
          style={styles.logoutBtn}
        >
          <Text style={styles.logoutText}>Keluar dari akun</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  splashRoot: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  splashCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  splashLogoOuter: {
    width: 96,
    height: 96,
    borderRadius: 26,
    backgroundColor: PRAKTO.card,
    borderWidth: 1.5,
    borderColor: PRAKTO.border,
    padding: 6,
    shadowColor: '#0F3D2B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  splashLogoInner: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  splashLogoImg: { width: '100%', height: '100%' },
  splashBrand: {
    fontSize: 32,
    fontWeight: '800',
    color: PRAKTO.primary,
    letterSpacing: -0.6,
    marginTop: 4,
  },
  splashTagline: {
    fontSize: 15,
    fontWeight: '700',
    color: PRAKTO.text,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 300,
  },
  splashBottom: {
    width: '100%',
    maxWidth: 260,
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 999,
    backgroundColor: '#E1E7E3',
    overflow: 'hidden',
  },
  progressFill: {
    width: '55%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: PRAKTO.primary,
  },
  progressText: {
    fontSize: 13,
    color: PRAKTO.sub,
    fontWeight: '500',
  },
  scroll: { flexGrow: 1, paddingHorizontal: 22 },
  inner: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  headerLogo: {
    width: 46,
    height: 46,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: PRAKTO.border,
    backgroundColor: PRAKTO.card,
  },
  headerBrand: { fontSize: 19, fontWeight: '800', color: PRAKTO.primary },
  headerSub: { fontSize: 12.5, color: PRAKTO.sub, fontWeight: '500' },
  salam: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: PRAKTO.border,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRAKTO.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  nama: { fontSize: 17, fontWeight: '800', color: PRAKTO.text, marginBottom: 2 },
  desc: { fontSize: 13.5, color: PRAKTO.sub, lineHeight: 19 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    borderColor: PRAKTO.border,
  },
  roleTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.primary },
  roleArrow: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: PRAKTO.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtn: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoutText: { fontSize: 14, fontWeight: '700', color: PRAKTO.red },
});
