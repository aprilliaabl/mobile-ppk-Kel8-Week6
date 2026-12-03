import { collection, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { COLLECTIONS, db, isFirebaseConfigured } from '../config/firebase';
import type { Anggota, Role } from '../constants/types';

function normalisasiRoleAnggota(nilai: unknown): Role {
  if (nilai === 'asprak') return 'asprak';
  if (nilai === 'aslab') return 'aslab';
  return 'praktikan';
}

/** Seluruh keanggotaan laboratorium (khusus asisten), diperbarui real-time. */
export function useSemuaAnggota(): { anggota: Anggota[]; loading: boolean; error: string | null } {
  const siap = Boolean(isFirebaseConfigured && db);
  const [anggota, setAnggota] = useState<Anggota[]>([]);
  const [loading, setLoading] = useState<boolean>(siap);
  const [error, setError] = useState<string | null>(
    siap ? null : 'Firebase belum dikonfigurasi.'
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      return;
    }
    const unsubscribe = onSnapshot(
      collection(db, COLLECTIONS.ANGGOTA),
      (snap) => {
        setAnggota(
          snap.docs.map((d): Anggota => {
            const x = d.data();
            return {
              id: d.id,
              userId: String(x.userId ?? ''),
              laboratoriumId: String(x.laboratoriumId ?? ''),
              nim: String(x.nim ?? ''),
              nama: String(x.nama ?? ''),
              kelas: String(x.kelas ?? ''),
              role: normalisasiRoleAnggota(x.role),
            };
          })
        );
        setLoading(false);
        setError(null);
      },
      (e) => {
        setLoading(false);
        setError(
          e.code === 'permission-denied'
            ? 'Kamu tidak memiliki izin melihat anggota.'
            : 'Gagal memuat anggota. Periksa koneksi.'
        );
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  return { anggota, loading, error };
}
