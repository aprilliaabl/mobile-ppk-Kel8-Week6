import {
  collection,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { COLLECTIONS, db, isFirebaseConfigured } from '../../../config/firebase';
import { pesanFirestore } from '../../../constants/sesiFirestore';
import {
  apakahRecordAngkaSama,
  potongChunkIds,
} from '../utils/realtimeSyncUtils';

export interface ActiveSessionSyncSnapshot {
  hadirPerSesi: Record<string, number>;
  izinPendingPerSesi: Record<string, number>;
  dariCache: boolean;
}

/**
 * Listener real-time hemat biaya untuk Dashboard Asprak (FR-13):
 * - Presensi: HANYA mendengarkan sesi yang sedang `dibuka` (bukan seluruh koleksi presensi).
 * - Izin: HANYA mendengarkan pengajuan berstatus `pending` pada sesi tanggung jawab yang belum ditutup.
 * Menggunakan perbandingan payload agar snapshot cache -> server identik tidak memicu flicker UI.
 */
export function langgananRingkasanSesiAktifAsprak(params: {
  sesiAktifIds: readonly string[];
  sesiPantauIzinIds: readonly string[];
  onData: (snapshot: ActiveSessionSyncSnapshot) => void;
  onError: (pesan: string) => void;
}): () => void {
  const { sesiAktifIds, sesiPantauIzinIds, onData, onError } = params;

  if (!isFirebaseConfigured || !db) {
    onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  const chunkPresensi = potongChunkIds(sesiAktifIds, 10);
  const chunkIzin = potongChunkIds(sesiPantauIzinIds, 10);

  if (chunkPresensi.length === 0 && chunkIzin.length === 0) {
    onData({ hadirPerSesi: {}, izinPendingPerSesi: {}, dariCache: false });
    return () => {};
  }

  const firestore = db;
  const presensiCountPerChunk = new Map<number, Record<string, number>>();
  const izinCountPerChunk = new Map<number, Record<string, number>>();
  const cacheFlags = new Map<string, boolean>();
  let dihentikan = false;
  let lastSnapshot: ActiveSessionSyncSnapshot | null = null;

  const pancarkanJikaBerubah = () => {
    if (dihentikan) return;

    const hadirPerSesi: Record<string, number> = {};
    for (const chunkMap of presensiCountPerChunk.values()) {
      for (const [sid, count] of Object.entries(chunkMap)) {
        hadirPerSesi[sid] = (hadirPerSesi[sid] ?? 0) + count;
      }
    }

    const izinPendingPerSesi: Record<string, number> = {};
    for (const chunkMap of izinCountPerChunk.values()) {
      for (const [sid, count] of Object.entries(chunkMap)) {
        izinPendingPerSesi[sid] = (izinPendingPerSesi[sid] ?? 0) + count;
      }
    }

    const dariCache = Array.from(cacheFlags.values()).some(Boolean);
    const next: ActiveSessionSyncSnapshot = {
      hadirPerSesi,
      izinPendingPerSesi,
      dariCache,
    };

    if (
      lastSnapshot &&
      lastSnapshot.dariCache === next.dariCache &&
      apakahRecordAngkaSama(lastSnapshot.hadirPerSesi, next.hadirPerSesi) &&
      apakahRecordAngkaSama(lastSnapshot.izinPendingPerSesi, next.izinPendingPerSesi)
    ) {
      return;
    }

    lastSnapshot = next;
    onData(next);
  };

  const unsubs: (() => void)[] = [];

  chunkPresensi.forEach((chunk, idx) => {
    const q = query(collection(firestore, COLLECTIONS.PRESENSI), where('sesiId', 'in', chunk));
    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dihentikan) return;
        const counts: Record<string, number> = {};
        for (const sid of chunk) counts[sid] = 0;
        for (const docSnap of snap.docs) {
          const data = docSnap.data();
          const sid = String(data.sesiId ?? '');
          if (sid && data.status === 'HADIR') {
            counts[sid] = (counts[sid] ?? 0) + 1;
          }
        }
        presensiCountPerChunk.set(idx, counts);
        cacheFlags.set(`p-${idx}`, snap.metadata.fromCache);
        pancarkanJikaBerubah();
      },
      (err) => {
        if (!dihentikan) onError(pesanFirestore(err));
      }
    );
    unsubs.push(unsub);
  });

  chunkIzin.forEach((chunk, idx) => {
    const q = query(
      collection(firestore, COLLECTIONS.IZIN),
      where('status', '==', 'pending'),
      where('sesiId', 'in', chunk)
    );
    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dihentikan) return;
        const counts: Record<string, number> = {};
        for (const docSnap of snap.docs) {
          const sid = String(docSnap.data().sesiId ?? '');
          if (sid) counts[sid] = (counts[sid] ?? 0) + 1;
        }
        izinCountPerChunk.set(idx, counts);
        cacheFlags.set(`i-${idx}`, snap.metadata.fromCache);
        pancarkanJikaBerubah();
      },
      (err) => {
        if (!dihentikan) onError(pesanFirestore(err));
      }
    );
    unsubs.push(unsub);
  });

  return () => {
    dihentikan = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
