import { Redirect, router } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AuthPrimaryButton,
  AuthShell,
  FieldInput,
  KotakGalat,
  PRAKTO,
  PilihanChip,
} from '../components/AuthShell';
import { DropdownSelect } from '../components/DropdownSelect';
import { auth, COLLECTIONS, db, isFirebaseConfigured } from '../config/firebase';
import { OPSI_KELAS } from '../constants/masterData';
import { pesanAuth } from '../constants/pesanAuth';
import { useAuth, type UserRole } from '../contexts/AuthContext';

type Errors = Partial<
  Record<'nama' | 'nim' | 'email' | 'password' | 'konfirmasi' | 'peran' | 'kode', string>
>;

/**
 * Kunci dokumen indeks NIM.
 * Huruf dibuat lowercase dan "/" diganti "-" agar aman sebagai ID dokumen.
 */
const kunciNim = (nim: string) => nim.trim().toLowerCase().replace(/\//g, '-');

export default function Register() {
  const { currentUser } = useAuth();

  const [nama, setNama] = useState('');
  const [nim, setNim] = useState('');
  const [kelas, setKelas] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [konfirmasi, setKonfirmasi] = useState('');

  const [peran, setPeran] = useState<UserRole[]>(['praktikan']);
  const [kode, setKode] = useState('');

  const [err, setErr] = useState<Errors>({});
  const [galat, setGalat] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sedangMendaftar, setSedangMendaftar] = useState(false);

  if (currentUser && !sedangMendaftar && !loading) {
    return <Redirect href="/" />;
  }

  const clearErr = (k: keyof Errors) => {
    if (err[k]) setErr((p) => ({ ...p, [k]: undefined }));
    if (galat) setGalat(null);
  };

  const togglePeran = (p: UserRole) => {
    setPeran((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
    clearErr('peran');
  };

  // Validasi real-time kecocokan Ulangi Kata Sandi dengan Kata Sandi.
  const konfirmasiMismatch = konfirmasi.length > 0 && konfirmasi !== password;
  const konfirmasiCocok =
    konfirmasi.length > 0 && password.length >= 6 && konfirmasi === password;
  const errorKonfirmasi =
    err.konfirmasi ??
    (konfirmasiMismatch ? 'Konfirmasi kata sandi tidak cocok.' : undefined);

  const validasi = (): Errors => {
    const e: Errors = {};
    const emailNormal = email.trim().toLowerCase();

    if (nama.trim().length < 3) {
      e.nama = 'Nama minimal 3 karakter.';
    }

    if (!/^[\w./-]{5,24}$/.test(nim.trim())) {
      e.nim = 'NIM tidak valid (5-24 karakter, tanpa spasi).';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormal)) {
      e.email = 'Format email tidak valid.';
    }

    if (password.length < 6) {
      e.password = 'Kata sandi minimal 6 karakter.';
    }

    if (!konfirmasi) {
      e.konfirmasi = 'Ulangi kata sandi wajib diisi.';
    } else if (konfirmasi !== password) {
      e.konfirmasi = 'Konfirmasi kata sandi tidak cocok.';
    }

    if (peran.length === 0) {
      e.peran = 'Pilih minimal satu peran.';
    }

    if (peran.includes('aslab') && peran.includes('asprak')) {
      e.peran = 'Pilih salah satu role staf: Aslab atau Asprak.';
    }

    if ((peran.includes('aslab') || peran.includes('asprak')) && !kode.trim()) {
      e.kode = 'Kode verifikasi staf wajib diisi.';
    }

    return e;
  };

  const daftar = async () => {
    const e = validasi();
    setErr(e);
    setGalat(null);

    if (Object.keys(e).length > 0) return;

    if (!isFirebaseConfigured || !auth || !db) {
      setGalat('Firebase belum dikonfigurasi. Periksa file .env.');
      return;
    }

    setLoading(true);
    setSedangMendaftar(true);

    const firestore = db;
    let dibuat: Awaited<ReturnType<typeof createUserWithEmailAndPassword>>['user'] | null =
      null;

    try {
      const emailNormal = email.trim().toLowerCase();
      const nimNormal = nim.trim();

      const cred = await createUserWithEmailAndPassword(auth, emailNormal, password);
      dibuat = cred.user;

      const batch = writeBatch(firestore);

      batch.set(doc(firestore, COLLECTIONS.NIM_INDEX, kunciNim(nimNormal)), {
        uid: cred.user.uid,
        nim: nimNormal,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(firestore, COLLECTIONS.USERS, cred.user.uid), {
        uid: cred.user.uid,
        nama: nama.trim(),
        nim: nimNormal,
        email: emailNormal,
        ...(kelas.trim() ? { kelas: kelas.trim().toUpperCase() } : {}),
        roles: peran,
        accountStatus: 'active',
        ...(peran.includes('aslab') ? { kodeAslab: kode.trim() } : {}),
        ...(peran.includes('asprak') ? { kodeAsprak: kode.trim() } : {}),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      await signOut(auth);

      setSedangMendaftar(false);
      setLoading(false);
      router.replace('/login');
    } catch (error) {
      console.error('Registration error:', error);

      if (dibuat) {
        try {
          await deleteUser(dibuat);
        } catch {
          await signOut(auth).catch(() => {});
        }
      }

      setSedangMendaftar(false);

      const code =
        typeof error === 'object' && error && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';

      if (code.includes('permission-denied')) {
        if (peran.includes('aslab')) {
          setGalat(
            'Pendaftaran Aslab ditolak. Periksa kode verifikasi Aslab dan pastikan NIM belum pernah didaftarkan.'
          );
        } else if (peran.includes('asprak')) {
          setGalat(
            'Pendaftaran Asprak ditolak. Periksa kode verifikasi Asprak dan pastikan NIM belum pernah didaftarkan.'
          );
        } else {
          setGalat(
            'Pendaftaran ditolak oleh Firebase. Pastikan NIM belum pernah didaftarkan dan Security Rules sudah sesuai.'
          );
        }
      } else if (code.includes('email-already-in-use')) {
        setGalat('Email tersebut sudah memiliki akun. Silakan masuk melalui tab Masuk.');
      } else if (code.includes('invalid-email')) {
        setGalat('Format email tidak valid.');
      } else if (code.includes('weak-password')) {
        setGalat('Kata sandi terlalu lemah. Gunakan minimal 6 karakter.');
      } else {
        setGalat(pesanAuth(error));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="register"
      judul="Buat akun praktikum"
      subjudul="Satu akun untuk jadwal, presensi, izin, dan tagihan praktikum."
    >
      {!!galat && <KotakGalat pesan={galat} />}

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>PERAN PENGGUNA</Text>
        <View style={styles.chips}>
          <PilihanChip
            label="Praktikan"
            aktif={peran.includes('praktikan')}
            onPress={() => togglePeran('praktikan')}
            disabled={loading}
          />
          <PilihanChip
            label="Asprak"
            aktif={peran.includes('asprak')}
            onPress={() => togglePeran('asprak')}
            disabled={loading}
          />
          <PilihanChip
            label="Aslab"
            aktif={peran.includes('aslab')}
            onPress={() => togglePeran('aslab')}
            disabled={loading}
          />
        </View>
        {!!err.peran && <Text style={styles.error}>{err.peran}</Text>}
        <Text style={styles.hint}>
          Pilih role sesuai kewenangan akun. Role Aslab dan Asprak membutuhkan kode verifikasi.
        </Text>
      </View>

      <FieldInput
        label="Nama Lengkap"
        value={nama}
        onChangeText={(t) => {
          setNama(t);
          clearErr('nama');
        }}
        placeholder="Nama sesuai KRS"
        autoCapitalize="words"
        leadingIcon="orang"
        error={err.nama}
        editable={!loading}
      />

      <FieldInput
        label="NIM"
        value={nim}
        onChangeText={(t) => {
          setNim(t);
          clearErr('nim');
        }}
        placeholder="24060123140001"
        leadingIcon="kartu"
        error={err.nim}
        editable={!loading}
        hint="NIM dipakai aslab untuk memasukkanmu ke laboratorium."
      />

      <FieldInput
        label="Email Kampus / Aktif"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          clearErr('email');
        }}
        placeholder="nama@students.undip.ac.id"
        keyboardType="email-address"
        leadingIcon="email"
        error={err.email}
        editable={!loading}
        hint="Gunakan email yang aktif. Tidak harus @students.undip.ac.id."
      />

      <FieldInput
        label="Kata Sandi"
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          clearErr('password');
          clearErr('konfirmasi');
        }}
        placeholder="Minimal 6 karakter"
        secure
        leadingIcon="kunci"
        error={err.password}
        hint={
          password.length > 0 && password.length < 6
            ? `Kurang ${6 - password.length} karakter lagi.`
            : undefined
        }
        editable={!loading}
      />

      <FieldInput
        label="Ulangi Kata Sandi"
        value={konfirmasi}
        onChangeText={(t) => {
          setKonfirmasi(t);
          clearErr('konfirmasi');
        }}
        placeholder="Ketik ulang kata sandi"
        secure
        leadingIcon="kunci"
        error={errorKonfirmasi}
        successMessage={konfirmasiCocok ? 'Kata sandi cocok.' : undefined}
        editable={!loading}
      />

      {peran.includes('praktikan') && (
        <DropdownSelect
          theme="light"
          label="Kelas (opsional)"
          value={kelas}
          placeholder="Pilih kelas (mis. IF-A)"
          options={OPSI_KELAS}
          onChange={setKelas}
          allowClear
          clearLabel="Kosongkan kelas"
          disabled={loading}
          hint="Bisa dikosongkan; aslab dapat mengisinya saat distribusi laboratorium."
        />
      )}

      {(peran.includes('aslab') || peran.includes('asprak')) && (
        <FieldInput
          label="Kode Verifikasi Staf"
          value={kode}
          onChangeText={(t) => {
            setKode(t);
            clearErr('kode');
          }}
          placeholder="Kode dari koordinator"
          secure
          leadingIcon="kunciStaf"
          error={err.kode}
          editable={!loading}
          hint="Kode diperlukan untuk mendaftarkan role Aslab atau Asprak."
        />
      )}

      <AuthPrimaryButton
        label={loading ? 'Mendaftarkan...' : 'Daftar Akun'}
        onPress={() => void daftar()}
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
  chips: {
    flexDirection: 'row',
    gap: 10,
  },
  error: {
    fontSize: 12,
    color: PRAKTO.red,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    color: PRAKTO.sub,
    lineHeight: 17,
  },
});
