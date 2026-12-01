import {
  collection,
  getDocs,
  limit,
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
import type { ActivityScopeFilter } from '../types';
import { hitungRentangPeriodeWib } from '../utils/activityFilterUtils';

const BATAS_RIWAYAT_TERBARU = 100;

export function apakahFirebaseRiwayatSiap(): boolean {
  return Boolean(isFirebaseConfigured && db);
}

function pastikanDb(): Firestore {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.');
  }
  return db;
}

export function terjemahkanGalatRiwayat(err: unknown): string {
  const kode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  if (kode.includes('permission-denied')) {
    return 'Akses ditolak saat memuat data kegiatan laboratorium.';
  }
  if (kode.includes('unavailable') || kode.includes('deadline-exceeded')) {
    return 'Tidak dapat terhubung ke server Firestore. Periksa koneksi internet Anda.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Gagal memuat kegiatan dan riwayat laboratorium. Silakan coba lagi.';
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

export function langgananMasterLabAktivitas(
  onData: (daftarLab: Laboratorium[]) => void,
  onError: (pesan: string) => void
): () => void {
  const firestore = pastikanDb();
  const q = query(collection(firestore, COLLECTIONS.LABORATORIUM), orderBy('nama', 'asc'));

  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map(dariDokumenLab)),
    (err) => onError(terjemahkanGalatRiwayat(err))
  );
}

/**
 * Berlangganan sesi berdasarkan rentang periode WIB (`hari`, `minggu`, `bulan`) atau `semua_riwayat`.
 * - Untuk `hari`/`minggu`/`bulan`: memakai range query `waktuMulai >= mulaiIso && waktuMulai <= selesaiIso`
 *   dengan `orderBy('waktuMulai', 'desc')` yang efisien pada single-field index Firestore.
 * - Untuk `semua_riwayat`: memakai composite index `status == 'ditutup' + orderBy('waktuMulai', 'desc')`
 *   disertai fallback otomatis bila index belum di-deploy ke project Firebase.
 */
export function langgananSesiBerdasarkanCakupan(
  cakupan: ActivityScopeFilter,
  acuanSekarang: Date,
  onData: (daftarSesi: Sesi[]) => void,
  onError: (pesan: string) => void
): () => void {
  const firestore = pastikanDb();
  const koleksiSesi = collection(firestore, COLLECTIONS.SESI);

  if (cakupan !== 'semua_riwayat') {
    const rentang = hitungRentangPeriodeWib(cakupan, acuanSekarang);
    const rangeQuery = query(
      koleksiSesi,
      where('waktuMulai', '>=', rentang.mulaiIso),
      where('waktuMulai', '<=', rentang.selesaiIso),
      orderBy('waktuMulai', 'desc')
    );

    return onSnapshot(
      rangeQuery,
      (snap) => onData(snap.docs.map(dariDokumenSesi)),
      (err) => onError(terjemahkanGalatRiwayat(err))
    );
  }

  let unsubFallback: (() => void) | null = null;
  const riwayatCompositeQuery = query(
    koleksiSesi,
    where('status', '==', 'ditutup'),
    orderBy('waktuMulai', 'desc'),
    limit(BATAS_RIWAYAT_TERBARU)
  );

  const unsubUtama = onSnapshot(
    riwayatCompositeQuery,
    (snap) => onData(snap.docs.map(dariDokumenSesi)),
    (err) => {
      const kode = 'code' in err ? String(err.code) : '';
      if (kode.includes('failed-precondition')) {
        // Fallback aman sebelum `firebase deploy --only firestore:indexes` dijalankan.
        const fallbackQuery = query(
          koleksiSesi,
          orderBy('waktuMulai', 'desc'),
          limit(BATAS_RIWAYAT_TERBARU)
        );
        unsubFallback = onSnapshot(
          fallbackQuery,
          (snapFallback) => onData(snapFallback.docs.map(dariDokumenSesi)),
          (errFallback) => onError(terjemahkanGalatRiwayat(errFallback))
        );
        return;
      }
      onError(terjemahkanGalatRiwayat(err));
    }
  );

  return () => {
    unsubUtama();
    unsubFallback?.();
  };
}

/** Muat ulang manual (pull-to-refresh) sesuai cakupan waktu aktif. */
export async function muatSnapshotAktivitasCakupan(
  cakupan: ActivityScopeFilter,
  acuanSekarang: Date
): Promise<Sesi[]> {
  const firestore = pastikanDb();
  const koleksiSesi = collection(firestore, COLLECTIONS.SESI);

  if (cakupan !== 'semua_riwayat') {
    const rentang = hitungRentangPeriodeWib(cakupan, acuanSekarang);
    const snap = await getDocs(
      query(
        koleksiSesi,
        where('waktuMulai', '>=', rentang.mulaiIso),
        where('waktuMulai', '<=', rentang.selesaiIso),
        orderBy('waktuMulai', 'desc')
      )
    );
    return snap.docs.map(dariDokumenSesi);
  }

  try {
    const snap = await getDocs(
      query(
        koleksiSesi,
        where('status', '==', 'ditutup'),
        orderBy('waktuMulai', 'desc'),
        limit(BATAS_RIWAYAT_TERBARU)
      )
    );
    return snap.docs.map(dariDokumenSesi);
  } catch (err) {
    const kode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (kode.includes('failed-precondition')) {
      const snapFallback = await getDocs(
        query(koleksiSesi, orderBy('waktuMulai', 'desc'), limit(BATAS_RIWAYAT_TERBARU))
      );
      return snapFallback.docs.map(dariDokumenSesi);
    }
    throw err;
  }
}
