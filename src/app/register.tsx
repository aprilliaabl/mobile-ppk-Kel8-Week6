import { Link, Redirect, router } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
} from 'firebase/auth';
import {
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthShell, FieldInput, KotakGalat, PilihanChip } from '../components/AuthShell';
import { Button } from '../components/Button';
import { auth, COLLECTIONS, db, isFirebaseConfigured } from '../config/firebase';
import { pesanAuth } from '../constants/pesanAuth';
import { W } from '../constants/warna';
import { useAuth, type UserRole } from '../contexts/AuthContext';

type Errors = Partial<
  Record<'nama' | 'nim' | 'email' | 'password' | 'konfirmasi' | 'peran' | 'kode', string>
>;

/**
 * Kunci dokumen indeks NIM.
 * Huruf dibuat lowercase dan "/" diganti "-" agar aman sebagai ID dokumen.
 */
const kunciNim = (nim: string) =>
  nim.trim().toLowerCase().replace(/\//g, '-');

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

  /*
   * Dipakai agar user yang baru selesai mendaftar
   * tidak langsung diarahkan ke halaman utama.
   */
  const [sedangMendaftar, setSedangMendaftar] = useState(false);

  /*
   * Jika user memang sudah login lalu membuka halaman register,
   * arahkan kembali ke halaman utama.
   *
   * Tetapi ketika proses registrasi sedang berlangsung,
   * jangan melakukan redirect otomatis.
   */
  if (currentUser && !sedangMendaftar && !loading) {
    return <Redirect href="/" />;
  }

  const togglePeran = (p: UserRole) => {
    setPeran((cur) =>
      cur.includes(p)
        ? cur.filter((x) => x !== p)
        : [...cur, p]
    );
  };

  const validasi = (): Errors => {
    const e: Errors = {};

    const emailNormal = email.trim().toLowerCase();

    if (nama.trim().length < 3) {
      e.nama = 'Nama minimal 3 karakter.';
    }

    if (!/^[\w./-]{5,24}$/.test(nim.trim())) {
      e.nim = 'NIM tidak valid (5-24 karakter, tanpa spasi).';
    }

    /*
     * Email TIDAK dibatasi harus @students.undip.ac.id.
     * Yang dicek hanya format email umum.
     */
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormal)) {
      e.email = 'Format email tidak valid.';
    }

    if (password.length < 6) {
      e.password = 'Password minimal 6 karakter.';
    }

    if (konfirmasi !== password) {
      e.konfirmasi = 'Konfirmasi password tidak sama.';
    }

    if (peran.length === 0) {
      e.peran = 'Pilih minimal satu peran.';
    }

    /*
     * Aslab dan Asprak tidak boleh dipilih bersamaan.
     * Praktikan boleh tetap dipilih bersama salah satunya.
     */
    if (
      peran.includes('aslab') &&
      peran.includes('asprak')
    ) {
      e.peran = 'Pilih salah satu role staf: Aslab atau Asprak.';
    }

    /*
     * Role staf membutuhkan kode verifikasi.
     */
    if (
      (peran.includes('aslab') || peran.includes('asprak')) &&
      !kode.trim()
    ) {
      e.kode = 'Kode verifikasi staf wajib diisi.';
    }

    return e;
  };

  const daftar = async () => {
    const e = validasi();

    setErr(e);
    setGalat(null);

    if (Object.keys(e).length > 0) {
      return;
    }

    if (!isFirebaseConfigured || !auth || !db) {
      setGalat('Firebase belum dikonfigurasi. Periksa file .env.');
      return;
    }

    setLoading(true);
    setSedangMendaftar(true);

    const firestore = db;

    let dibuat: Awaited<
      ReturnType<typeof createUserWithEmailAndPassword>
    >['user'] | null = null;

    try {
      const emailNormal = email.trim().toLowerCase();
      const nimNormal = nim.trim();

      /*
       * 1. Membuat akun Firebase Authentication.
       *
       * Firebase akan otomatis membuat user menjadi authenticated.
       * Karena itu setelah proses Firestore selesai kita akan signOut
       * agar user tetap harus login melalui halaman login.
       */
      const cred = await createUserWithEmailAndPassword(
        auth,
        emailNormal,
        password
      );

      dibuat = cred.user;

      /*
       * 2. Buat batch untuk:
       *    - nimIndex/{nim}
       *    - users/{uid}
       *
       * Keduanya harus berhasil bersama-sama.
       */
      const batch = writeBatch(firestore);

      /*
       * Indeks NIM.
       * Digunakan untuk mencegah satu NIM dipakai lebih dari satu akun.
       */
      batch.set(
        doc(
          firestore,
          COLLECTIONS.NIM_INDEX,
          kunciNim(nimNormal)
        ),
        {
          uid: cred.user.uid,
          nim: nimNormal,
          createdAt: serverTimestamp(),
        }
      );

      /*
       * Profil user.
       */
      batch.set(
        doc(
          firestore,
          COLLECTIONS.USERS,
          cred.user.uid
        ),
        {
          uid: cred.user.uid,
          nama: nama.trim(),
          nim: nimNormal,
          email: emailNormal,

          ...(kelas.trim()
            ? {
                kelas: kelas.trim().toUpperCase(),
              }
            : {}),

          roles: peran,

          accountStatus: 'active',

          ...(peran.includes('aslab')
            ? {
                kodeAslab: kode.trim(),
              }
            : {}),

          ...(peran.includes('asprak')
            ? {
                kodeAsprak: kode.trim(),
              }
            : {}),

          createdAt: serverTimestamp(),
        }
      );

      /*
       * 3. Simpan kedua dokumen.
       */
      await batch.commit();

      /*
       * 4. Registrasi BERHASIL.
       *
       * Jangan biarkan Firebase tetap login otomatis.
       * User harus masuk melalui halaman Login.
       */
      await signOut(auth);

      setSedangMendaftar(false);
      setLoading(false);

      /*
       * 5. Arahkan ke halaman login.
       */
      router.replace('/login');

      return;
    } catch (error) {
      console.error('Registration error:', error);

      /*
       * Kalau Authentication berhasil tetapi Firestore gagal,
       * hapus kembali akun Authentication yang baru dibuat.
       */
      if (dibuat) {
        try {
          await deleteUser(dibuat);
        } catch {
          await signOut(auth).catch(() => {});
        }
      }

      setSedangMendaftar(false);

      const code =
        typeof error === 'object' &&
        error &&
        'code' in error
          ? String(
              (error as { code: unknown }).code
            )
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
        setGalat(
          'Email tersebut sudah memiliki akun. Silakan masuk melalui halaman Login.'
        );
      } else if (code.includes('invalid-email')) {
        setGalat('Format email tidak valid.');
      } else if (code.includes('weak-password')) {
        setGalat('Password terlalu lemah. Gunakan minimal 6 karakter.');
      } else {
        setGalat(pesanAuth(error));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      judul="Buat Akun"
      subjudul="Satu akun untuk semua praktikum kamu"
    >
      {!!galat && <KotakGalat pesan={galat} />}

      <FieldInput
        label="Nama Lengkap"
        value={nama}
        onChangeText={setNama}
        placeholder="Nama sesuai KRS"
        autoCapitalize="words"
        error={err.nama}
        editable={!loading}
      />

      <FieldInput
        label="NIM"
        value={nim}
        onChangeText={setNim}
        placeholder="24060123140001"
        error={err.nim}
        editable={!loading}
        hint="NIM dipakai aslab untuk memasukkanmu ke laboratorium."
      />

      <FieldInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="nama@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        error={err.email}
        editable={!loading}
        hint="Gunakan email yang aktif. Tidak harus @students.undip.ac.id."
      />

      <FieldInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Minimal 6 karakter"
        secure
        error={err.password}
        editable={!loading}
      />

      <FieldInput
        label="Ulangi Password"
        value={konfirmasi}
        onChangeText={setKonfirmasi}
        placeholder="Ketik ulang password"
        secure
        error={err.konfirmasi}
        editable={!loading}
      />

      <View style={{ gap: 8 }}>
        <Text style={styles.label}>Peran</Text>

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

        {!!err.peran && (
          <Text style={styles.error}>
            {err.peran}
          </Text>
        )}

        <Text style={styles.hint}>
          Pilih role sesuai kewenangan akun. Role Aslab dan
          Asprak membutuhkan kode verifikasi.
        </Text>
      </View>

      {peran.includes('praktikan') && (
        <FieldInput
          label="Kelas (opsional)"
          value={kelas}
          onChangeText={setKelas}
          placeholder="IF-2B"
          autoCapitalize="characters"
          editable={!loading}
          hint="Bisa dikosongkan; aslab dapat mengisinya saat distribusi laboratorium."
        />
      )}

      {(peran.includes('aslab') ||
        peran.includes('asprak')) && (
        <FieldInput
          label="Kode Verifikasi Staf"
          value={kode}
          onChangeText={setKode}
          placeholder="Kode dari koordinator"
          secure
          error={err.kode}
          editable={!loading}
          hint="Kode diperlukan untuk mendaftarkan role Aslab atau Asprak."
        />
      )}

      <Button
        label={
          loading
            ? 'Mendaftarkan...'
            : 'Daftar'
        }
        onPress={daftar}
        disabled={loading}
      />

      <View style={styles.baris}>
        <Text style={styles.sub}>
          Sudah punya akun?{' '}
        </Text>

        <Link href="/login" asChild>
          <Pressable disabled={loading}>
            <Text style={styles.link}>
              Masuk di sini
            </Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: W.text,
  },

  chips: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },

  error: {
    fontSize: 12,
    color: W.red,
    fontWeight: '600',
  },

  hint: {
    fontSize: 12,
    color: W.sub,
    lineHeight: 17,
  },

  baris: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },

  sub: {
    color: W.sub,
    fontSize: 14,
  },

  link: {
    color: W.blue,
    fontWeight: '700',
    fontSize: 14,
  },
});