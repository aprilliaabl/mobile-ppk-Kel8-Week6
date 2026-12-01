import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from './AuthShell';
import { Button } from './Button';
import { HeaderCard } from './HeaderCard';
import { Ikon } from './Ikon';
import { inisial } from '../constants/format';
import { useLaboratoriumList } from '../constants/laboratoriumStore';
import { W, warnaAvatar } from '../constants/warna';
import { useAuth } from '../contexts/AuthContext';
import { useCurrentUser } from '../hooks/use-current-user';

/** Tab "Akun": identitas, keanggotaan laboratorium, ganti peran (bila punya dua), dan keluar. */
export function AkunPanel({
  role,
  theme = 'dark',
}: {
  role: 'aslab' | 'asprak' | 'praktikan';
  theme?: 'dark' | 'light';
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser(role);
  const { currentUser, keanggotaan, setActiveRole, logout } = useAuth();
  const labs = useLaboratoriumList();
  const [keluar, setKeluar] = useState(false);

  const punyaDuaPeran = (currentUser?.roles.length ?? 0) > 1;
  const milikPeran = keanggotaan.filter((a) => a.role === role);

  const handleKeluar = async () => {
    setKeluar(true);
    try {
      await logout();
    } finally {
      setKeluar(false);
      router.replace('/');
    }
  };

  if (theme === 'light') {
    const roleLabel =
      role === 'aslab' ? 'ASLAB' : role === 'asprak' ? 'ASPRAK' : 'PRAKTIKAN';
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: PRAKTO.bg }}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110 },
        ]}
      >
        <StatusBar style="dark" />
        <View style={styles.inner}>
          <View style={lightStyles.topRow}>
            <View>
              <Text style={lightStyles.pageTitle}>Profil & Akun</Text>
              <Text style={lightStyles.pageSub}>Identitas dan keanggotaan laboratorium</Text>
            </View>
            <View style={lightStyles.roleBadge}>
              <Text style={lightStyles.roleBadgeText}>{roleLabel}</Text>
            </View>
          </View>

          {/* Hero Card Emerald */}
          <View style={lightStyles.heroCard}>
            <View style={lightStyles.heroRow}>
              <View style={lightStyles.heroAvatar}>
                <Text style={lightStyles.heroAvatarText}>{inisial(user.nama || '?')}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={lightStyles.heroName}>{user.nama}</Text>
                <Text style={lightStyles.heroEmail}>{user.email}</Text>
                <Text style={lightStyles.heroMeta}>
                  {user.nim ? `NIM ${user.nim}` : 'NIM belum diisi'}
                  {role === 'praktikan' && user.kelasList?.length
                    ? ` • Kelas ${user.kelasList.join(', ')}`
                    : ''}
                </Text>
              </View>
            </View>
          </View>

          {/* Laboratorium Saya */}
          <View style={lightStyles.card}>
            <Text style={lightStyles.cardTitle}>
              {role === 'aslab'
                ? 'Laboratorium yang saya kelola'
                : role === 'asprak'
                ? 'Laboratorium yang saya asuh'
                : 'Laboratorium saya'}
            </Text>
            {milikPeran.length === 0 ? (
              <Text style={lightStyles.desc}>
                {role === 'aslab'
                  ? 'Kamu dapat mengelola seluruh data laboratorium sesuai kewenangan Aslab.'
                  : role === 'asprak'
                  ? 'Kamu belum ditempatkan di laboratorium tertentu. Hubungi Aslab untuk distribusi laboratorium.'
                  : 'Kamu belum dimasukkan ke laboratorium mana pun. Hubungi aslab dengan menyebutkan NIM-mu.'}
              </Text>
            ) : (
              milikPeran.map((a) => {
                const lab = labs.find((l) => l.id === a.laboratoriumId);
                return (
                  <View key={a.id} style={lightStyles.labItem}>
                    <View style={lightStyles.labIconWrap}>
                      <Ikon nama="lab" size={18} color={PRAKTO.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={lightStyles.labName}>{lab?.nama ?? a.laboratoriumId}</Text>
                      <Text style={lightStyles.labMeta}>
                        {lab?.mataKuliah ?? lab?.gedung ?? ''}
                        {a.kelas ? ` • Kelas ${a.kelas}` : ''}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* Ganti Peran jika Multi-role */}
          {punyaDuaPeran && (
            <View style={lightStyles.card}>
              <Text style={lightStyles.cardTitle}>Ganti Peran</Text>
              <Text style={lightStyles.desc}>
                Akunmu memiliki lebih dari satu role. Sekarang kamu memakai peran{' '}
                {role === 'aslab' ? 'Aslab' : role === 'asprak' ? 'Asprak' : 'Praktikan'}.
              </Text>
              <View style={{ gap: 8 }}>
                {currentUser?.roles
                  .filter((r) => r !== role)
                  .map((r) => (
                    <Pressable
                      key={r}
                      onPress={() => {
                        setActiveRole(r);
                        router.replace('/');
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        lightStyles.switchBtn,
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Text style={lightStyles.switchBtnText}>
                        Pindah ke peran {r === 'aslab' ? 'Aslab' : r === 'asprak' ? 'Asprak' : 'Praktikan'}
                      </Text>
                      <Ikon nama="panahKanan" size={16} color={PRAKTO.primary} />
                    </Pressable>
                  ))}
              </View>
            </View>
          )}

          {/* Keluar */}
          <View style={lightStyles.card}>
            <Text style={lightStyles.cardTitle}>Sesi Akun</Text>
            <Text style={lightStyles.desc}>
              Keluar dari akun ini. Notifikasi untuk akun ini di perangkat ini akan dihentikan.
            </Text>
            <Pressable
              onPress={handleKeluar}
              disabled={keluar}
              accessibilityRole="button"
              style={({ pressed }) => [
                lightStyles.logoutBtn,
                keluar && { opacity: 0.6 },
                pressed && !keluar && { opacity: 0.85 },
              ]}
            >
              <Text style={lightStyles.logoutBtnText}>
                {keluar ? 'Keluar...' : 'Keluar dari akun'}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: W.bg }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 }]}
    >
      <View style={styles.inner}>
        <HeaderCard badge={role === 'aslab' ? 'ASLAB' : role === 'asprak' ? 'ASPRAK' : 'PRAKTIKAN'} title="Akun" subtitle="Identitas dan pengaturan akun">
          <View style={styles.profil}>
            <View style={[styles.avatar, { backgroundColor: warnaAvatar(user.id || 'x') }]}>
              <Text style={styles.avatarText}>{inisial(user.nama || '?')}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.nama}>{user.nama}</Text>
              <Text style={styles.sub}>{user.email}</Text>
              <Text style={styles.sub}>
                {user.nim ? `NIM ${user.nim}` : 'NIM belum diisi'}
                {role === 'praktikan' && user.kelasList?.length ? ` • ${user.kelasList.join(', ')}` : ''}
              </Text>
            </View>
          </View>
        </HeaderCard>

        <View style={styles.card}>
          <Text style={styles.judul}>{role === 'aslab' ? 'Laboratorium yang saya kelola' : role === 'asprak' ? 'Laboratorium yang saya asuh' : 'Laboratorium saya'}</Text>
          {milikPeran.length === 0 ? (
            <Text style={styles.desc}>
              {role === 'aslab'
                ? 'Kamu dapat mengelola seluruh data laboratorium sesuai kewenangan Aslab.'
                : role === 'asprak'
                ? 'Kamu belum ditempatkan di laboratorium tertentu. Hubungi Aslab untuk distribusi laboratorium.'
                : 'Kamu belum dimasukkan ke laboratorium mana pun. Hubungi aslab dengan menyebutkan NIM-mu.'}
            </Text>
          ) : (
            milikPeran.map((a) => {
              const lab = labs.find((l) => l.id === a.laboratoriumId);
              return (
                <View key={a.id} style={styles.baris}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.labNama}>{lab?.nama ?? a.laboratoriumId}</Text>
                    <Text style={styles.sub}>{lab?.mataKuliah ?? lab?.gedung ?? ''}{a.kelas ? ` • Kelas ${a.kelas}` : ''}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {punyaDuaPeran && (
          <View style={styles.card}>
            <Text style={styles.judul}>Ganti peran</Text>
            <Text style={styles.desc}>
              Akunmu memiliki lebih dari satu role. Sekarang kamu memakai peran {role === 'aslab' ? 'Aslab' : role === 'asprak' ? 'Asprak' : 'Praktikan'}.
            </Text>
            <View style={{ gap: 8 }}>
              {currentUser?.roles.filter((r) => r !== role).map((r) => (
                <Button
                  key={r}
                  label={`Pindah ke peran ${r === 'aslab' ? 'Aslab' : r === 'asprak' ? 'Asprak' : 'Praktikan'}`}
                  variant="outline"
                  onPress={() => {
                    setActiveRole(r);
                    router.replace('/');
                  }}
                />
              ))}
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.judul}>Keluar</Text>
          <Text style={styles.desc}>Keluar dari akun ini. Notifikasi untuk akun ini di perangkat ini akan dihentikan.</Text>
          <Button label={keluar ? 'Keluar...' : 'Keluar dari akun'} variant="danger" onPress={handleKeluar} disabled={keluar} />
        </View>
      </View>
    </ScrollView>
  );
}

const lightStyles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: { fontSize: 24, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.4 },
  pageSub: { fontSize: 13, color: PRAKTO.sub, marginTop: 2 },
  roleBadge: {
    backgroundColor: PRAKTO.emeraldSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '800', color: PRAKTO.primary, letterSpacing: 0.5 },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 24,
    padding: 20,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAvatarText: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  heroName: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroEmail: { fontSize: 13, color: 'rgba(255, 255, 255, 0.84)' },
  heroMeta: { fontSize: 12.5, color: 'rgba(255, 255, 255, 0.78)', fontFamily: PRAKTO.mono, marginTop: 2 },
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: PRAKTO.text },
  desc: { fontSize: 13, color: PRAKTO.sub, lineHeight: 19 },
  labItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.bg,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  labIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labName: { fontSize: 14.5, fontWeight: '700', color: PRAKTO.text },
  labMeta: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 2 },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PRAKTO.primary,
    backgroundColor: PRAKTO.primarySoft,
  },
  switchBtnText: { fontSize: 14, fontWeight: '800', color: PRAKTO.primary },
  logoutBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: PRAKTO.redSoft,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtnText: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.red },
});

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14 },
  profil: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, backgroundColor: W.cardAlt, borderRadius: 14, padding: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  nama: { fontSize: 17, fontWeight: '800', color: W.text },
  sub: { fontSize: 13, color: W.sub, marginTop: 2 },
  card: { backgroundColor: W.card, borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: W.line },
  judul: { fontSize: 16, fontWeight: '800', color: W.text },
  desc: { fontSize: 13, color: W.sub, lineHeight: 19 },
  baris: { flexDirection: 'row', alignItems: 'center', backgroundColor: W.cardAlt, borderRadius: 12, padding: 12 },
  labNama: { fontSize: 14, fontWeight: '700', color: W.text },
});
