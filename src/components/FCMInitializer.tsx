
import * as Notifications from 'expo-notifications';
import {
  collection,
  onSnapshot,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { useEffect } from 'react';

import { COLLECTIONS, db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';

import {
  listenForegroundMessages,
  registerFCMToken,
} from '../services/notificationService';

async function kirimNotifikasiLokal(
  title: string,
  body: string,
  data: Record<string, string> = {},
) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: null,
    });
  } catch (error) {
    console.error('[FR-22] Gagal menampilkan notifikasi:', error);
  }
}

export default function FCMInitializer() {
  const { currentUser } = useAuth();

  // Listener pesan FCM ketika aplikasi terbuka.
  useEffect(() => {
    return listenForegroundMessages();
  }, []);

  // Registrasi token FCM pengguna.
  useEffect(() => {
    if (!currentUser?.uid) return;

    let isActive = true;
    let unsubscribeToken: (() => void) | undefined;

    const setupFCM = async () => {
      try {
        const result = await registerFCMToken(currentUser.uid);

        if (!isActive) {
          result.unsubscribeToken();
          return;
        }

        unsubscribeToken = result.unsubscribeToken;
      } catch (error) {
        console.error('[FCM] Gagal melakukan registrasi:', error);
      }
    };

    void setupFCM();

    return () => {
      isActive = false;
      unsubscribeToken?.();
    };
  }, [currentUser?.uid]);

  // FR-22: Notifikasi ketika sesi dibuka atau jadwal berubah.
  useEffect(() => {
    if (
      !currentUser?.uid ||
      !currentUser.kelas ||
      !currentUser.roles?.includes('praktikan')
    ) {
      return;
    }

    const sesiSebelumnya = new Map<string, DocumentData>();
    let snapshotPertama = true;

    const q = query(
      collection(db, COLLECTIONS.SESI),
      where('kelas', '==', currentUser.kelas),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        console.log('[FR-22] Sesi snapshot diterima:', snapshot.size);

        snapshot.docChanges().forEach((change) => {
          console.log('[FR-22] Perubahan sesi:', {
            id: change.doc.id,
            type: change.type,
            status: change.doc.data().status,
          });
        });  

        if (snapshotPertama) {
          snapshot.docs.forEach((item) => {
            sesiSebelumnya.set(item.id, item.data());
          });

          snapshotPertama = false;
          return;
        }

        snapshot.docChanges().forEach((change) => {
          if (change.type === 'removed') {
            sesiSebelumnya.delete(change.doc.id);
            return;
          }

          const sesudah = change.doc.data();
          const sebelum = sesiSebelumnya.get(change.doc.id);

          sesiSebelumnya.set(change.doc.id, sesudah);

          if (!sebelum || change.type !== 'modified') return;

          const sesiDibuka =
            sebelum.status !== 'dibuka' && sesudah.status === 'dibuka';

          const kolomJadwal = [
            'waktuMulai',
            'waktuSelesai',
            'ruang',
            'laboratoriumId',
            'kelas',
            'nama',
          ];

          const jadwalBerubah =
            !sesiDibuka &&
            kolomJadwal.some(
              (field) => sebelum[field] !== sesudah[field],
            );

          if (sesiDibuka) {
            void kirimNotifikasiLokal(
              'Sesi Praktikum Dibuka',
              `Sesi ${sesudah.nama || 'praktikum'} sudah dibuka. Silakan lakukan presensi.`,
              { sesiId: change.doc.id, tipe: 'sesi_dibuka' },
            );
          } else if (jadwalBerubah) {
            void kirimNotifikasiLokal(
              'Perubahan Jadwal Praktikum',
              `Jadwal ${sesudah.nama || 'praktikum'} mengalami perubahan.`,
              { sesiId: change.doc.id, tipe: 'jadwal_berubah' },
            );
          }
        });
      },
      (error) => {
        console.error('[FR-22] Gagal memantau sesi:', error);
      },
    );

    return unsubscribe;
  }, [currentUser?.uid, currentUser?.kelas, currentUser?.roles]);

  // FR-22: Notifikasi keputusan pengajuan izin.
  useEffect(() => {
    if (
      !currentUser?.uid ||
      !currentUser.roles?.includes('praktikan')
    ) {
      return;
    }

    const izinSebelumnya = new Map<string, DocumentData>();
    let snapshotPertama = true;

    const q = query(
      collection(db, COLLECTIONS.IZIN),
      where('praktikanId', '==', currentUser.uid),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshotPertama) {
          snapshot.docs.forEach((item) => {
            izinSebelumnya.set(item.id, item.data());
          });

          snapshotPertama = false;
          return;
        }

        snapshot.docChanges().forEach((change) => {
          if (change.type === 'removed') {
            izinSebelumnya.delete(change.doc.id);
            return;
          }

          const sesudah = change.doc.data();
          const sebelum = izinSebelumnya.get(change.doc.id);

          izinSebelumnya.set(change.doc.id, sesudah);

          if (
            !sebelum ||
            change.type !== 'modified' ||
            sebelum.status !== 'pending'
          ) {
            return;
          }

          if (sesudah.status === 'disetujui') {
            void kirimNotifikasiLokal(
              'Pengajuan Izin Disetujui',
              'Pengajuan izin praktikum kamu telah disetujui.',
              { izinId: change.doc.id, tipe: 'izin_disetujui' },
            );
          } else if (sesudah.status === 'ditolak') {
            void kirimNotifikasiLokal(
              'Pengajuan Izin Ditolak',
              'Pengajuan izin praktikum kamu belum disetujui.',
              { izinId: change.doc.id, tipe: 'izin_ditolak' },
            );
          }
        });
      },
      (error) => {
        console.error('[FR-22] Gagal memantau izin:', error);
      },
    );

    return unsubscribe;
  }, [currentUser?.uid, currentUser?.roles]);

  return null;
}