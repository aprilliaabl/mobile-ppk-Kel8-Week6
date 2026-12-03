import { Redirect } from 'expo-router';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AuthPrimaryButton,
  AuthShell,
  FieldInput,
  KotakGalat,
  KotakInfo,
  PRAKTO,
  PilihanChip,
} from '../components/AuthShell';
import { auth, isFirebaseConfigured } from '../config/firebase';
import { pesanAuth } from '../constants/pesanAuth';
import { useAuth, type UserRole } from '../contexts/AuthContext';

const LABEL_PERAN: Record<UserRole, string> = {
  praktikan: 'Praktikan',
  asprak: 'Asprak',
  aslab: 'Aslab',
};

export default function Login() {
  const { currentUser, setActiveRole } = useAuth();
  const [preferensiPeran, setPreferensiPeran] = useState<UserRole>('praktikan');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Setelah login berhasil dan profil termuat, halaman awal menentukan tujuan sesuai peran.
  if (currentUser) return <Redirect href="/" />;

  const validasi = (): string | null => {
    if (!email.trim() || !password) return 'Email dan kata sandi wajib diisi.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Format email tidak valid.';
    if (!isFirebaseConfigured || !auth) return 'Firebase belum dikonfigurasi. Periksa file .env.';
    return null;
  };

  const masuk = async () => {
    setInfo(null);
    const err = validasi();
    if (err) return setGalat(err);
    setGalat(null);
    setLoading(true);
    try {
      setActiveRole(preferensiPeran);
      await signInWithEmailAndPassword(auth!, email.trim().toLowerCase(), password);
    } catch (e) {
      setGalat(pesanAuth(e));
    } finally {
      setLoading(false);
    }
  };

  const lupaPassword = async () => {
    setInfo(null);
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return setGalat('Isi email yang valid dulu, lalu ketuk "Lupa sandi?".');
    }
    if (!auth) return setGalat('Firebase belum dikonfigurasi. Periksa file .env.');
    setGalat(null);
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      setInfo('Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim.');
    } catch (e) {
      setGalat(pesanAuth(e));
    }
  };

  return (
    <AuthShell
      mode="login"
      judul="Masuk ke akun praktikum"
      subjudul="Gunakan email terdaftar pada laboratorium Informatika."
    >
      {!!galat && <KotakGalat pesan={galat} />}
      {!!info && <KotakInfo pesan={info} />}

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>PERAN PENGGUNA</Text>
        <View style={styles.chipsRow}>
          <PilihanChip
            label="Praktikan"
            aktif={preferensiPeran === 'praktikan'}
            onPress={() => setPreferensiPeran('praktikan')}
            disabled={loading}
          />
          <PilihanChip
            label="Asprak"
            aktif={preferensiPeran === 'asprak'}
            onPress={() => setPreferensiPeran('asprak')}
            disabled={loading}
          />
          <PilihanChip
            label="Aslab"
            aktif={preferensiPeran === 'aslab'}
            onPress={() => setPreferensiPeran('aslab')}
            disabled={loading}
          />
        </View>
      </View>

      <FieldInput
        label="Email Kampus / Akun"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          if (galat) setGalat(null);
        }}
        placeholder="nama@students.undip.ac.id"
        keyboardType="email-address"
        leadingIcon="email"
        editable={!loading}
      />

      <FieldInput
        label="Kata Sandi"
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          if (galat) setGalat(null);
        }}
        placeholder="Minimal 6 karakter"
        secure
        leadingIcon="kunci"
        rightLabel="Lupa sandi?"
        onRightLabelPress={() => void lupaPassword()}
        editable={!loading}
      />

      <AuthPrimaryButton
        label={loading ? 'Memproses...' : `Masuk sebagai ${LABEL_PERAN[preferensiPeran]}`}
        onPress={() => void masuk()}
        disabled={loading}
        showArrow={!loading}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: PRAKTO.sub,
  },
  chipsRow: { flexDirection: 'row', gap: 10 },
});
