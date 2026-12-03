import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { klasifikasikanAlasanIzin } from '../../../ai/absenceClassifier';
import { COLLECTIONS, db, isFirebaseConfigured } from '../../../config/firebase';
import {
  bangunDataTagihanDenda,
  buatIdTagihanDenda,
  DEFAULT_GRACE_PERIOD_MENIT,
  DEFAULT_NOMINAL_DENDA,
} from '../../../constants/dendaStore';
import { buatIdIzin } from '../../../constants/izinStore';
import {
  buatIdPresensi,
  type CatatanPresensi,
  formatJamPresensi,
  formatTanggalPresensi,
} from '../../../constants/presensiStore';
import { pesanFirestore } from '../../../constants/sesiFirestore';
import type {
  Anggota,
  PengajuanIzin,
  Pengguna,
  Sesi,
  StatusSesi,
  TagihanDenda,
} from '../../../constants/types';
import type { SessionAttendanceRow, TargetStatusPresensiAsprak } from '../types';
import { validasiTransisiStatusSesi } from '../utils/attendanceUtils';
import {
  apakahDaftarIzinSama,
  apakahDaftarPresensiSama,
} from '../utils/realtimeSyncUtils';

const STATUS_DENDA_DAPAT_DIBEBASKAN = new Set(['BELUM_DIBAYAR', 'PENDING', 'FAILED']);

function pastikanFirestore() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Konfigurasi Firebase belum tersedia.');
  }
  return db;
}

function petakanAnggota(d: QueryDocumentSnapshot<DocumentData>): Anggota {
  const x = d.data();
  return {
    id: d.id,
    userId: String(x.userId ?? ''),
    laboratoriumId: String(x.laboratoriumId ?? ''),
    nim: String(x.nim ?? ''),
    nama: String(x.nama ?? ''),
    kelas: String(x.kelas ?? ''),
    role: x.role === 'aslab' ? 'aslab' : x.role === 'asprak' ? 'asprak' : 'praktikan',
  };
}

/** Membuka sesi praktikum secara atomic dengan validasi transisi status (FR-12). */
export async function bukaSesiAsprak(sesiId: string, catatan?: string): Promise<void> {
  const firestore = pastikanFirestore();
  try {
    await runTransaction(firestore, async (tx) => {
      const ref = doc(firestore, COLLECTIONS.SESI, sesiId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Sesi praktikum tidak ditemukan.');
      const statusSaatIni = snap.data().status as StatusSesi;
      const cek = validasiTransisiStatusSesi(statusSaatIni, 'dibuka');
      if (!cek.valid) throw new Error(cek.alasan ?? 'Sesi tidak dapat dibuka.');

      tx.update(ref, {
        status: 'dibuka',
        catatan: catatan?.trim() ?? '',
        dibukaPada: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && !('code' in err)) throw err;
    throw new Error(pesanFirestore(err));
  }
}

/** Menutup sesi praktikum secara atomic dengan validasi transisi status (FR-12). */
export async function tutupSesiAsprak(sesiId: string): Promise<void> {
  const firestore = pastikanFirestore();
  try {
    await runTransaction(firestore, async (tx) => {
      const ref = doc(firestore, COLLECTIONS.SESI, sesiId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Sesi praktikum tidak ditemukan.');
      const statusSaatIni = snap.data().status as StatusSesi;
      const cek = validasiTransisiStatusSesi(statusSaatIni, 'ditutup');
      if (!cek.valid) throw new Error(cek.alasan ?? 'Sesi tidak dapat ditutup.');

      tx.update(ref, {
        status: 'ditutup',
        ditutupPada: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && !('code' in err)) throw err;
    throw new Error(pesanFirestore(err));
  }
}

/** Listener real-time presensi terarah hanya untuk satu sesi (FR-12 & FR-13). */
export function langgananPresensiSesi(
  sesiId: string,
  callbacks: {
    onData: (list: CatatanPresensi[], meta: { dariCache: boolean; tertunda: boolean }) => void;
    onError: (pesan: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  const q = query(collection(db, COLLECTIONS.PRESENSI), where('sesiId', '==', sesiId));
  let lastList: CatatanPresensi[] | null = null;
  let lastMetaKey = '';
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const list: CatatanPresensi[] = snap.docs
        .map((d) => ({
          ...(d.data() as CatatanPresensi),
          id: d.id,
        }))
        .sort((a, b) => (a.id ?? '').localeCompare(b.id ?? ''));
      const meta = {
        dariCache: snap.metadata.fromCache,
        tertunda: snap.metadata.hasPendingWrites,
      };
      const metaKey = `${meta.dariCache ? 1 : 0}:${meta.tertunda ? 1 : 0}`;
      if (lastList !== null && lastMetaKey === metaKey && apakahDaftarPresensiSama(lastList, list)) {
        return;
      }
      lastList = list;
      lastMetaKey = metaKey;
      callbacks.onData(list, meta);
    },
    (err) => callbacks.onError(pesanFirestore(err))
  );
}

/** Listener real-time pengajuan izin terarah hanya untuk satu sesi (FR-12 & FR-13). */
export function langgananIzinSesi(
  sesiId: string,
  callbacks: {
    onData: (list: PengajuanIzin[], meta: { dariCache: boolean; tertunda: boolean }) => void;
    onError: (pesan: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  const q = query(collection(db, COLLECTIONS.IZIN), where('sesiId', '==', sesiId));
  let lastList: PengajuanIzin[] | null = null;
  let lastMetaKey = '';
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const list: PengajuanIzin[] = snap.docs
        .map((d) => {
          const data = d.data() as PengajuanIzin;
          return {
            ...data,
            id: d.id,
            klasifikasiAI: data.klasifikasiAI ?? klasifikasikanAlasanIzin(data.alasan ?? ''),
          };
        })
        .sort((a, b) => a.id.localeCompare(b.id));
      const meta = {
        dariCache: snap.metadata.fromCache,
        tertunda: snap.metadata.hasPendingWrites,
      };
      const metaKey = `${meta.dariCache ? 1 : 0}:${meta.tertunda ? 1 : 0}`;
      if (lastList !== null && lastMetaKey === metaKey && apakahDaftarIzinSama(lastList, list)) {
        return;
      }
      lastList = list;
      lastMetaKey = metaKey;
      callbacks.onData(list, meta);
    },
    (err) => callbacks.onError(pesanFirestore(err))
  );
}

/** Listener real-time roster praktikan untuk laboratorium & kelas sesi terkait. */
export function langgananRosterSesi(
  laboratoriumId: string,
  kelas: string,
  callbacks: {
    onData: (list: Anggota[]) => void;
    onError: (pesan: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  const kelasNorm = kelas.trim().toUpperCase();
  const q = query(
    collection(db, COLLECTIONS.ANGGOTA),
    where('laboratoriumId', '==', laboratoriumId),
    where('kelas', '==', kelasNorm),
    where('role', '==', 'praktikan')
  );

  return onSnapshot(
    q,
    (snap) => callbacks.onData(snap.docs.map(petakanAnggota)),
    (err) => callbacks.onError(pesanFirestore(err))
  );
}

/** Listener real-time tagihan denda terarah hanya untuk satu sesi. */
export function langgananDendaSesi(
  sesiId: string,
  callbacks: {
    onData: (list: TagihanDenda[]) => void;
    onError: (pesan: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  const q = query(collection(db, COLLECTIONS.DENDA), where('sesiId', '==', sesiId));
  return onSnapshot(
    q,
    (snap) => {
      const list: TagihanDenda[] = snap.docs.map((d) => ({
        ...(d.data() as TagihanDenda),
        id: d.id,
      }));
      callbacks.onData(list);
    },
    (err) => callbacks.onError(pesanFirestore(err))
  );
}

/**
 * Mengubah status kehadiran seorang praktikan oleh Asprak secara atomic dalam satu transaksi
 * yang menyinkronkan koleksi `presensi`, `izin`, dan `denda` sekaligus (FR-12).
 */
export async function ubahStatusPresensiPraktikan(params: {
  sesi: Sesi;
  baris: SessionAttendanceRow;
  statusTujuan: TargetStatusPresensiAsprak;
  asprak: Pengguna;
}): Promise<void> {
  const { sesi, baris, statusTujuan, asprak } = params;
  if (!asprak.id?.trim() || asprak.role !== 'asprak') {
    throw new Error('Hanya Asprak yang berwenang mengelola presensi praktikan.');
  }

  const firestore = pastikanFirestore();
  const docId = buatIdPresensi(sesi.id, baris.praktikanId);
  const dendaId = buatIdTagihanDenda(sesi.id, baris.praktikanId);
  const now = new Date();
  const nowIso = now.toISOString();

  try {
    await runTransaction(firestore, async (tx) => {
      const presensiRef = doc(firestore, COLLECTIONS.PRESENSI, docId);
      const izinRef = doc(firestore, COLLECTIONS.IZIN, docId);
      const dendaRef = doc(firestore, COLLECTIONS.DENDA, dendaId);

      const [presensiSnap, izinSnap, dendaSnap] = await Promise.all([
        tx.get(presensiRef),
        tx.get(izinRef),
        tx.get(dendaRef),
      ]);

      const dendaAda = dendaSnap.exists();
      const dendaStatus = dendaAda ? String(dendaSnap.data()?.status ?? '') : '';
      const dendaBisaDibebaskan = dendaAda && STATUS_DENDA_DAPAT_DIBEBASKAN.has(dendaStatus);

      if (statusTujuan === 'TEPAT_WAKTU') {
        if (izinSnap.exists() && izinSnap.data()?.status === 'disetujui') {
          tx.update(izinRef, {
            status: 'ditolak',
            diprosesOleh: asprak.nama,
            diprosesOlehId: asprak.id,
            diprosesPada: nowIso,
            updatedAt: serverTimestamp(),
          });
        }

        if (presensiSnap.exists()) {
          tx.update(presensiRef, {
            terlambat: false,
            menitTerlambat: 0,
            dicatatOlehAsprak: true,
            diperbaruiOleh: asprak.nama,
            diperbaruiOlehId: asprak.id,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(presensiRef, {
            id: docId,
            sesiId: sesi.id,
            namaSesi: sesi.nama,
            kelas: sesi.kelas,
            praktikanId: baris.praktikanId,
            namaPraktikan: baris.nama,
            nimPraktikan: baris.nim === '-' ? '' : baris.nim,
            tanggal: formatTanggalPresensi(now),
            waktuKehadiran: formatJamPresensi(now),
            createdAtIso: nowIso,
            status: 'HADIR',
            ...(sesi.laboratoriumId ? { labId: sesi.laboratoriumId } : {}),
            terlambat: false,
            menitTerlambat: 0,
            dicatatOlehAsprak: true,
            diperbaruiOleh: asprak.nama,
            diperbaruiOlehId: asprak.id,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (dendaBisaDibebaskan) {
          tx.update(dendaRef, {
            status: 'DIBEBASKAN',
            alasanPembebasan: 'Status kehadiran dikoreksi menjadi Hadir Tepat Waktu oleh Asprak.',
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      if (statusTujuan === 'TERLAMBAT') {
        if (izinSnap.exists() && izinSnap.data()?.status === 'disetujui') {
          tx.update(izinRef, {
            status: 'ditolak',
            diprosesOleh: asprak.nama,
            diprosesOlehId: asprak.id,
            diprosesPada: nowIso,
            updatedAt: serverTimestamp(),
          });
        }

        const grace = sesi.gracePeriodMenit ?? DEFAULT_GRACE_PERIOD_MENIT;
        const mulaiMs = Date.parse(sesi.waktuMulai);
        const lewatMenit = !Number.isNaN(mulaiMs)
          ? Math.max(1, Math.ceil((now.getTime() - (mulaiMs + grace * 60_000)) / 60_000))
          : 1;
        const menitTerlambatFinal = Math.max(1, baris.menitTerlambat || lewatMenit);

        if (presensiSnap.exists()) {
          tx.update(presensiRef, {
            terlambat: true,
            menitTerlambat: menitTerlambatFinal,
            tagihanDendaId: dendaId,
            dicatatOlehAsprak: true,
            diperbaruiOleh: asprak.nama,
            diperbaruiOlehId: asprak.id,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(presensiRef, {
            id: docId,
            sesiId: sesi.id,
            namaSesi: sesi.nama,
            kelas: sesi.kelas,
            praktikanId: baris.praktikanId,
            namaPraktikan: baris.nama,
            nimPraktikan: baris.nim === '-' ? '' : baris.nim,
            tanggal: formatTanggalPresensi(now),
            waktuKehadiran: formatJamPresensi(now),
            createdAtIso: nowIso,
            status: 'HADIR',
            ...(sesi.laboratoriumId ? { labId: sesi.laboratoriumId } : {}),
            terlambat: true,
            menitTerlambat: menitTerlambatFinal,
            tagihanDendaId: dendaId,
            dicatatOlehAsprak: true,
            diperbaruiOleh: asprak.nama,
            diperbaruiOlehId: asprak.id,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (!dendaAda) {
          const dataTagihan = bangunDataTagihanDenda({
            sesiId: sesi.id,
            namaSesi: sesi.nama,
            kelas: sesi.kelas,
            praktikanId: baris.praktikanId,
            namaPraktikan: baris.nama,
            nimPraktikan: baris.nim === '-' ? '' : baris.nim,
            presensiId: docId,
            menitKeterlambatan: menitTerlambatFinal,
            gracePeriodMenit: grace,
            nominal: sesi.nominalDenda ?? DEFAULT_NOMINAL_DENDA,
            now,
          });
          tx.set(dendaRef, { ...dataTagihan, createdAt: serverTimestamp() });
        }
        return;
      }

      if (statusTujuan === 'IZIN') {
        if (izinSnap.exists()) {
          tx.update(izinRef, {
            status: 'disetujui',
            diprosesOleh: asprak.nama,
            diprosesOlehId: asprak.id,
            diprosesPada: nowIso,
            updatedAt: serverTimestamp(),
          });
        } else {
          const alasanManual = 'Izin dicatat dan disetujui langsung oleh Asprak.';
          tx.set(izinRef, {
            id: docId,
            sesiId: sesi.id,
            namaSesi: sesi.nama,
            kelas: sesi.kelas,
            praktikanId: baris.praktikanId,
            namaPraktikan: baris.nama,
            nimPraktikan: baris.nim === '-' ? '' : baris.nim,
            alasan: alasanManual,
            status: 'disetujui',
            klasifikasiAI: klasifikasikanAlasanIzin(alasanManual),
            tanggalPengajuan: formatTanggalPresensi(now),
            waktuPengajuan: formatJamPresensi(now),
            createdAtIso: nowIso,
            diprosesOleh: asprak.nama,
            diprosesOlehId: asprak.id,
            diprosesPada: nowIso,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (presensiSnap.exists()) {
          tx.delete(presensiRef);
        }

        if (dendaBisaDibebaskan) {
          tx.update(dendaRef, {
            status: 'DIBEBASKAN',
            alasanPembebasan: 'Izin praktikum telah disetujui oleh Asprak (Excused Absence).',
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      // statusTujuan === 'TIDAK_HADIR' (Belum Hadir / Alfa)
      if (presensiSnap.exists()) {
        tx.delete(presensiRef);
      }
      if (izinSnap.exists() && izinSnap.data()?.status === 'disetujui') {
        tx.update(izinRef, {
          status: 'ditolak',
          diprosesOleh: asprak.nama,
          diprosesOlehId: asprak.id,
          diprosesPada: nowIso,
          updatedAt: serverTimestamp(),
        });
      }
      if (dendaBisaDibebaskan) {
        tx.update(dendaRef, {
          status: 'DIBEBASKAN',
          alasanPembebasan: 'Presensi dibatalkan / diubah menjadi tidak hadir oleh Asprak.',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (err instanceof Error && !('code' in err)) throw err;
    throw new Error(pesanFirestore(err));
  }
}

/**
 * Memproses keputusan izin praktikan secara atomic dalam satu transaksi:
 * - Memperbarui status izin + audit pemroses (`diprosesOleh`, `diprosesOlehId`, `diprosesPada`)
 * - Bila disetujui: menghapus catatan presensi yang bertentangan dan membebaskan tagihan denda belum lunas.
 */
export async function prosesPengajuanIzinAtomik(params: {
  izinId: string;
  sesiId: string;
  praktikanId: string;
  keputusan: 'disetujui' | 'ditolak';
  asprak: Pengguna;
}): Promise<{ diprosesOleh: string; diprosesPada: string }> {
  const { izinId, sesiId, praktikanId, keputusan, asprak } = params;
  if (!asprak.id?.trim() || asprak.role !== 'asprak') {
    throw new Error('Hanya Asprak yang berwenang memproses pengajuan izin.');
  }

  const firestore = pastikanFirestore();
  const targetIzinId = izinId || buatIdIzin(sesiId, praktikanId);
  const presensiId = buatIdPresensi(sesiId, praktikanId);
  const dendaId = buatIdTagihanDenda(sesiId, praktikanId);
  const diprosesPada = new Date().toISOString();
  const diprosesOleh = asprak.nama;

  try {
    await runTransaction(firestore, async (tx) => {
      const izinRef = doc(firestore, COLLECTIONS.IZIN, targetIzinId);
      const presensiRef = doc(firestore, COLLECTIONS.PRESENSI, presensiId);
      const dendaRef = doc(firestore, COLLECTIONS.DENDA, dendaId);

      const [izinSnap, presensiSnap, dendaSnap] = await Promise.all([
        tx.get(izinRef),
        tx.get(presensiRef),
        tx.get(dendaRef),
      ]);

      if (!izinSnap.exists()) {
        throw new Error('Data pengajuan izin tidak ditemukan di server.');
      }
      if (izinSnap.data()?.status !== 'pending') {
        throw new Error('Pengajuan izin ini sudah diproses sebelumnya dan tidak dapat diubah ulang.');
      }

      tx.update(izinRef, {
        status: keputusan,
        diprosesOleh,
        diprosesOlehId: asprak.id,
        diprosesPada,
        updatedAt: serverTimestamp(),
      });

      if (keputusan === 'disetujui') {
        if (presensiSnap.exists()) {
          tx.delete(presensiRef);
        }
        if (
          dendaSnap.exists() &&
          STATUS_DENDA_DAPAT_DIBEBASKAN.has(String(dendaSnap.data()?.status ?? ''))
        ) {
          tx.update(dendaRef, {
            status: 'DIBEBASKAN',
            alasanPembebasan: 'Izin praktikum telah disetujui oleh Asprak (Excused Absence).',
            updatedAt: serverTimestamp(),
          });
        }
      }
    });

    return { diprosesOleh, diprosesPada };
  } catch (err) {
    if (err instanceof Error && !('code' in err)) throw err;
    throw new Error(pesanFirestore(err));
  }
}
