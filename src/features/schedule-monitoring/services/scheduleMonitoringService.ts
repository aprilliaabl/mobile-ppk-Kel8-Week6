import {
  collection,
  getDocs,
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

export function apakahFirestoreJadwalSiap(): boolean {
  return Boolean(isFirebaseConfigured && db);
}

function pastikanDb(): Firestore {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.');
  }
  return db;
}

export function terjemahkanGalatJadwal(err: unknown): string {
  const kode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  if (kode.includes('permission-denied')) {
    return 'Akses ditolak saat memuat jadwal praktikum.';
  }
  if (kode.includes('unavailable') || kode.includes('deadline-exceeded')) {
    return 'Koneksi ke server terputus. Periksa jaringan internet Anda.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Gagal memuat jadwal dan lokasi laboratorium. Silakan coba lagi.';
}

function dariDokumenLab(d: QueryDocumentSnapshot<DocumentData>): Laboratorium {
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
  };
}

function dariDokumenSesi(d: QueryDocumentSnapshot<DocumentData>): Sesi {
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

export interface CallbackLanggananJadwal {
  onLaboratorium: (daftarLab: Laboratorium[]) => void;
  onSesiAktifMendatang: (daftarSesi: Sesi[]) => void;
  onError: (pesan: string) => void;
}

/**
 * Berlangganan jadwal praktikum aktif & akan datang beserta lokasi laboratorium secara real-time (FR-08).
 * Query `sesi` difilter hanya untuk `status in ['dibuka', 'belum_dibuka']` sehingga sesi lampau yang telah
 * ditutup tidak ikut membebani pembacaan dokumen.
 */
export function langgananJadwalMonitoring(callbacks: CallbackLanggananJadwal): () => void {
  const firestore = pastikanDb();

  const labQuery = query(
    collection(firestore, COLLECTIONS.LABORATORIUM),
    orderBy('nama', 'asc')
  );
  const sesiQuery = query(
    collection(firestore, COLLECTIONS.SESI),
    where('status', 'in', ['dibuka', 'belum_dibuka'])
  );

  const unsubLab = onSnapshot(
    labQuery,
    (snap) => callbacks.onLaboratorium(snap.docs.map(dariDokumenLab)),
    (err) => callbacks.onError(terjemahkanGalatJadwal(err))
  );

  const unsubSesi = onSnapshot(
    sesiQuery,
    (snap) => callbacks.onSesiAktifMendatang(snap.docs.map(dariDokumenSesi)),
    (err) => callbacks.onError(terjemahkanGalatJadwal(err))
  );

  return () => {
    unsubLab();
    unsubSesi();
  };
}

/** Mengambil ulang snapshot jadwal dan laboratorium terbaru saat Aslab melakukan pull-to-refresh. */
export async function muatSnapshotJadwalMonitoring(): Promise<{
  daftarLab: Laboratorium[];
  daftarSesi: Sesi[];
}> {
  const firestore = pastikanDb();
  const [labSnap, sesiSnap] = await Promise.all([
    getDocs(query(collection(firestore, COLLECTIONS.LABORATORIUM), orderBy('nama', 'asc'))),
    getDocs(
      query(collection(firestore, COLLECTIONS.SESI), where('status', 'in', ['dibuka', 'belum_dibuka']))
    ),
  ]);

  return {
    daftarLab: labSnap.docs.map(dariDokumenLab),
    daftarSesi: sesiSnap.docs.map(dariDokumenSesi),
  };
}
