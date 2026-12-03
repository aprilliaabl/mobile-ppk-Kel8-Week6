import {
  collection,
  getCountFromServer,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { COLLECTIONS, db, isFirebaseConfigured } from '../../../config/firebase';
import type { Laboratorium, Sesi, StatusSesi } from '../../../constants/types';
import type { PraktikanLabMembership } from '../types';

export function apakahFirebaseSiap(): boolean {
  return Boolean(isFirebaseConfigured && db);
}

function pastikanFirestore(): Firestore {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.');
  }
  return db;
}

export function terjemahkanGalatOverview(err: unknown): string {
  const kode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  if (kode.includes('permission-denied')) {
    return 'Akses ditolak. Pastikan akun aktif menggunakan peran Aslab.';
  }
  if (kode.includes('unavailable') || kode.includes('deadline-exceeded')) {
    return 'Tidak dapat terhubung ke server Firestore. Periksa koneksi internet Anda.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Gagal memuat ringkasan laboratorium. Silakan coba lagi.';
}

function petakanDokumenLab(d: QueryDocumentSnapshot<DocumentData>): Laboratorium {
  const x = d.data();
  return {
    id: d.id,
    nama: String(x.nama ?? ''),
    kode: String(x.kode ?? d.id),
    gedung: String(x.gedung ?? ''),
    lantai: typeof x.lantai === 'number' || typeof x.lantai === 'string' ? x.lantai : 1,
    latitude: Number(x.latitude ?? 0),
    longitude: Number(x.longitude ?? 0),
    radius: Number(x.radius ?? 25),
    gracePeriodMinutes: Number(x.gracePeriodMinutes ?? 15),
    nominalDenda: typeof x.nominalDenda === 'number' ? x.nominalDenda : undefined,
    deskripsi: x.deskripsi ? String(x.deskripsi) : undefined,
    mataKuliah: x.mataKuliah ? String(x.mataKuliah) : undefined,
    createdAtIso:
      x.createdAt && typeof x.createdAt.toDate === 'function'
        ? x.createdAt.toDate().toISOString()
        : undefined,
  };
}

function petakanDokumenPraktikan(
  d: QueryDocumentSnapshot<DocumentData>
): PraktikanLabMembership {
  const x = d.data();
  return {
    id: d.id,
    userId: String(x.userId ?? ''),
    laboratoriumId: String(x.laboratoriumId ?? ''),
    nim: String(x.nim ?? ''),
    kelas: String(x.kelas ?? ''),
  };
}

function petakanDokumenSesi(d: QueryDocumentSnapshot<DocumentData>): Sesi {
  const x = d.data();
  const statusMentah = x.status;
  const status: StatusSesi =
    statusMentah === 'dibuka' || statusMentah === 'ditutup' ? statusMentah : 'belum_dibuka';

  return {
    id: d.id,
    nama: String(x.nama ?? ''),
    kelas: String(x.kelas ?? ''),
    ruang: String(x.ruang ?? ''),
    laboratoriumId: x.laboratoriumId ? String(x.laboratoriumId) : undefined,
    latitude: typeof x.latitude === 'number' ? x.latitude : undefined,
    longitude: typeof x.longitude === 'number' ? x.longitude : undefined,
    radius: typeof x.radius === 'number' ? x.radius : 25,
    gracePeriodMenit: typeof x.gracePeriodMenit === 'number' ? x.gracePeriodMenit : undefined,
    nominalDenda: typeof x.nominalDenda === 'number' ? x.nominalDenda : undefined,
    waktuMulai: String(x.waktuMulai ?? ''),
    waktuSelesai: String(x.waktuSelesai ?? ''),
    status,
    jumlahPeserta: Number(x.jumlahPeserta ?? 0),
    catatan: x.catatan ? String(x.catatan) : undefined,
    dibukaPada: x.dibukaPada ? String(x.dibukaPada) : undefined,
    ditutupPada: x.ditutupPada ? String(x.ditutupPada) : undefined,
  };
}

export interface RingkasanHitunganServer {
  totalLab: number;
  totalSesiSelesai: number;
}

/**
 * Mengambil jumlah laboratorium dan jumlah sesi selesai menggunakan Firestore `getCountFromServer()`
 * agar tidak perlu membaca seluruh dokumen sesi historis yang sudah ditutup.
 */
export async function ambilHitunganRingkasServer(): Promise<RingkasanHitunganServer> {
  const firestore = pastikanFirestore();
  const labRef = collection(firestore, COLLECTIONS.LABORATORIUM);
  const sesiSelesaiQuery = query(
    collection(firestore, COLLECTIONS.SESI),
    where('status', '==', 'ditutup')
  );

  const [labCountSnap, sesiSelesaiCountSnap] = await Promise.all([
    getCountFromServer(labRef),
    getCountFromServer(sesiSelesaiQuery),
  ]);

  return {
    totalLab: labCountSnap.data().count,
    totalSesiSelesai: sesiSelesaiCountSnap.data().count,
  };
}

export interface CallbackLanggananOverviewLab {
  onLaboratorium: (daftar: Laboratorium[]) => void;
  onKeanggotaanPraktikan: (daftar: PraktikanLabMembership[]) => void;
  onSesiAktifDanMendatang: (daftar: Sesi[]) => void;
  onError: (pesan: string) => void;
}

/**
 * Berlangganan data real-time untuk FR-07 secara hemat pembacaan dokumen:
 * 1. `laboratorium` untuk daftar ruang & status per lab.
 * 2. `laboratoriumAnggota` difilter khusus `role == 'praktikan'` (tidak mengunduh dokumen asprak).
 * 3. `sesi` difilter khusus `status in ['dibuka', 'belum_dibuka']` (tidak mengunduh sesi riwayat yang sudah ditutup).
 */
export function langgananOverviewLaboratorium(
  callbacks: CallbackLanggananOverviewLab
): () => void {
  const firestore = pastikanFirestore();

  const labQuery = query(
    collection(firestore, COLLECTIONS.LABORATORIUM),
    orderBy('nama', 'asc')
  );
  const praktikanQuery = query(
    collection(firestore, COLLECTIONS.ANGGOTA),
    where('role', '==', 'praktikan')
  );
  const sesiAktifQuery = query(
    collection(firestore, COLLECTIONS.SESI),
    where('status', 'in', ['dibuka', 'belum_dibuka'])
  );

  const unsubLab = onSnapshot(
    labQuery,
    (snap) => callbacks.onLaboratorium(snap.docs.map(petakanDokumenLab)),
    (err) => callbacks.onError(terjemahkanGalatOverview(err))
  );

  const unsubPraktikan = onSnapshot(
    praktikanQuery,
    (snap) => callbacks.onKeanggotaanPraktikan(snap.docs.map(petakanDokumenPraktikan)),
    (err) => callbacks.onError(terjemahkanGalatOverview(err))
  );

  const unsubSesi = onSnapshot(
    sesiAktifQuery,
    (snap) => callbacks.onSesiAktifDanMendatang(snap.docs.map(petakanDokumenSesi)),
    (err) => callbacks.onError(terjemahkanGalatOverview(err))
  );

  return () => {
    unsubLab();
    unsubPraktikan();
    unsubSesi();
  };
}
