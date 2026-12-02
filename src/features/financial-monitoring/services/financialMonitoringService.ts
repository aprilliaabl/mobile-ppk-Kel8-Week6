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
import type {
  Laboratorium,
  RiwayatPembayaran,
  Sesi,
  StatusSesi,
  StatusTagihanDenda,
  TagihanDenda,
} from '../../../constants/types';

export function apakahFirebaseKeuanganSiap(): boolean {
  return Boolean(isFirebaseConfigured && db);
}

function pastikanDb(): Firestore {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.');
  }
  return db;
}

export function terjemahkanGalatKeuangan(err: unknown): string {
  const kode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  if (kode.includes('permission-denied')) {
    return 'Akses ditolak. Data pemantauan keuangan denda hanya diizinkan untuk peran Aslab.';
  }
  if (kode.includes('unavailable') || kode.includes('deadline-exceeded')) {
    return 'Tidak dapat terhubung ke server Firestore. Periksa koneksi internet Anda.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Gagal memuat data catatan denda dan keuangan. Silakan coba lagi.';
}

function normalisasiStatusDenda(statusMentah: unknown): StatusTagihanDenda {
  if (
    statusMentah === 'LUNAS' ||
    statusMentah === 'PENDING' ||
    statusMentah === 'FAILED' ||
    statusMentah === 'DIBEBASKAN'
  ) {
    return statusMentah;
  }
  return 'BELUM_DIBAYAR';
}

function dariDokumenRiwayatPembayaran(
  d: QueryDocumentSnapshot<DocumentData>
): RiwayatPembayaran {
  const x = d.data();

  return {
    id: d.id,
    orderIdMidtrans: String(x.orderIdMidtrans ?? d.id),
    tagihanId: String(x.tagihanId ?? ''),
    praktikanId: String(x.praktikanId ?? ''),
    namaPraktikan: String(x.namaPraktikan ?? ''),
    sesiId: String(x.sesiId ?? ''),
    namaSesi: String(x.namaSesi ?? ''),
    kelas: String(x.kelas ?? ''),
    nominal: Number(x.nominal ?? 0),
    tanggalTagihan: String(x.tanggalTagihan ?? ''),
    waktuTransaksiIso: String(x.waktuTransaksiIso ?? ''),
    waktuSelesaiIso: x.waktuSelesaiIso ? String(x.waktuSelesaiIso) : undefined,
    dibayarPada: x.dibayarPada ? String(x.dibayarPada) : undefined,
    status: normalisasiStatusDenda(x.status),
    metodePembayaran: x.metodePembayaran ? String(x.metodePembayaran) : undefined,
    midtransTransactionId: x.midtransTransactionId
      ? String(x.midtransTransactionId)
      : undefined,
    midtransStatus: x.midtransStatus ? String(x.midtransStatus) : undefined,
    snapRedirectUrl: x.snapRedirectUrl ? String(x.snapRedirectUrl) : undefined,
    updatedAtIso: x.updatedAtIso ? String(x.updatedAtIso) : undefined,
  };
}

function dariDokumenDenda(d: QueryDocumentSnapshot<DocumentData>): TagihanDenda {
  const x = d.data();

  return {
    id: d.id,
    praktikanId: String(x.praktikanId ?? ''),
    namaPraktikan: String(x.namaPraktikan ?? ''),
    nimPraktikan: x.nimPraktikan ? String(x.nimPraktikan) : undefined,
    sesiId: String(x.sesiId ?? ''),
    namaSesi: String(x.namaSesi ?? ''),
    kelas: String(x.kelas ?? ''),
    presensiId: x.presensiId ? String(x.presensiId) : undefined,
    nominal: Number(x.nominal ?? 0),
    status: normalisasiStatusDenda(x.status),
    alasan: String(x.alasan ?? ''),
    alasanPembebasan: x.alasanPembebasan ? String(x.alasanPembebasan) : undefined,
    menitKeterlambatan: Number(x.menitKeterlambatan ?? 0),
    tanggalTagihan: String(x.tanggalTagihan ?? ''),
    createdAtIso: String(x.createdAtIso ?? ''),
    dibayarPada: x.dibayarPada ? String(x.dibayarPada) : undefined,
    orderIdMidtrans: x.orderIdMidtrans ? String(x.orderIdMidtrans) : undefined,
    snapToken: x.snapToken ? String(x.snapToken) : undefined,
    snapRedirectUrl: x.snapRedirectUrl ? String(x.snapRedirectUrl) : undefined,
    metodePembayaran: x.metodePembayaran ? String(x.metodePembayaran) : undefined,
    midtransTransactionId: x.midtransTransactionId
      ? String(x.midtransTransactionId)
      : undefined,
    midtransStatus: x.midtransStatus ? String(x.midtransStatus) : undefined,
    updatedAtIso: x.updatedAtIso ? String(x.updatedAtIso) : undefined,
  };
}

function dariDokumenSesi(d: QueryDocumentSnapshot<DocumentData>): Sesi {
  const x = d.data();
  const s = x.status;
  const status: StatusSesi =
    s === 'dibuka' || s === 'ditutup' ? s : 'belum_dibuka';

  return {
    id: d.id,
    nama: String(x.nama ?? ''),
    kelas: String(x.kelas ?? ''),
    ruang: String(x.ruang ?? ''),
    laboratoriumId: x.laboratoriumId ? String(x.laboratoriumId) : undefined,
    latitude: typeof x.latitude === 'number' ? x.latitude : undefined,
    longitude: typeof x.longitude === 'number' ? x.longitude : undefined,
    radius: typeof x.radius === 'number' ? x.radius : 25,
    waktuMulai: String(x.waktuMulai ?? ''),
    waktuSelesai: String(x.waktuSelesai ?? ''),
    status,
    jumlahPeserta: Number(x.jumlahPeserta ?? 0),
    catatan: x.catatan ? String(x.catatan) : undefined,
    dibukaPada: x.dibukaPada ? String(x.dibukaPada) : undefined,
    ditutupPada: x.ditutupPada ? String(x.ditutupPada) : undefined,
  };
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

/**
 * Berlangganan real-time KHUSUS dokumen `riwayatPembayaran` yang telah terverifikasi (`status == 'LUNAS'`).
 */
export function langgananPembayaranTerverifikasi(
  onData: (daftar: RiwayatPembayaran[]) => void,
  onError: (pesan: string) => void
): () => void {
  const firestore = pastikanDb();
  const koleksi = collection(firestore, COLLECTIONS.RIWAYAT_PEMBAYARAN);

  let unsubFallback: (() => void) | null = null;

  const queryUtama = query(
    koleksi,
    where('status', '==', 'LUNAS'),
    orderBy('updatedAtIso', 'desc')
  );

  const unsubUtama = onSnapshot(
    queryUtama,
    (snap) => onData(snap.docs.map(dariDokumenRiwayatPembayaran)),
    (err) => {
      const kode = 'code' in err ? String(err.code) : '';
      if (kode.includes('failed-precondition')) {
        const queryFallback = query(koleksi, where('status', '==', 'LUNAS'));
        unsubFallback = onSnapshot(
          queryFallback,
          (snapFallback) => onData(snapFallback.docs.map(dariDokumenRiwayatPembayaran)),
          (errFallback) => onError(terjemahkanGalatKeuangan(errFallback))
        );
        return;
      }
      onError(terjemahkanGalatKeuangan(err));
    }
  );

  return () => {
    unsubUtama();
    unsubFallback?.();
  };
}

/** Mengambil ulang snapshot transaksi pembayaran terverifikasi (`status == 'LUNAS'`) saat pull-to-refresh. */
export async function muatSnapshotPembayaranTerverifikasi(): Promise<RiwayatPembayaran[]> {
  const firestore = pastikanDb();
  const koleksi = collection(firestore, COLLECTIONS.RIWAYAT_PEMBAYARAN);

  try {
    const snap = await getDocs(
      query(koleksi, where('status', '==', 'LUNAS'), orderBy('updatedAtIso', 'desc'))
    );
    return snap.docs.map(dariDokumenRiwayatPembayaran);
  } catch (err) {
    const kode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (kode.includes('failed-precondition')) {
      const snapFallback = await getDocs(query(koleksi, where('status', '==', 'LUNAS')));
      return snapFallback.docs.map(dariDokumenRiwayatPembayaran);
    }
    throw err;
  }
}

export interface CallbackLanggananCatatanDenda {
  onDenda: (daftar: TagihanDenda[]) => void;
  onPembayaranLunas: (daftar: RiwayatPembayaran[]) => void;
  onSesi: (daftar: Sesi[]) => void;
  onLaboratorium: (daftar: Laboratorium[]) => void;
  onError: (pesan: string) => void;
}

/**
 * Berlangganan catatan denda lengkap untuk panel Kelola Aslab:
 * - `denda` untuk daftar siapa saja yang terkena denda beserta statusnya,
 * - `riwayatPembayaran` khusus `status == 'LUNAS'` untuk perhitungan ringkasan keuangan terverifikasi (FR-10),
 * - `sesi` & `laboratorium` untuk memetakan jadwal pelaksanaan dan nama ruang laboratorium.
 */
export function langgananCatatanDendaLengkap(
  callbacks: CallbackLanggananCatatanDenda
): () => void {
  const firestore = pastikanDb();

  const unsubPembayaranLunas = langgananPembayaranTerverifikasi(
    callbacks.onPembayaranLunas,
    callbacks.onError
  );

  const dendaQuery = query(
    collection(firestore, COLLECTIONS.DENDA),
    orderBy('createdAtIso', 'desc')
  );
  const sesiQuery = query(collection(firestore, COLLECTIONS.SESI));
  const labQuery = query(
    collection(firestore, COLLECTIONS.LABORATORIUM),
    orderBy('nama', 'asc')
  );

  const unsubDenda = onSnapshot(
    dendaQuery,
    (snap) => callbacks.onDenda(snap.docs.map(dariDokumenDenda)),
    (err) => callbacks.onError(terjemahkanGalatKeuangan(err))
  );

  const unsubSesi = onSnapshot(
    sesiQuery,
    (snap) => callbacks.onSesi(snap.docs.map(dariDokumenSesi)),
    (err) => callbacks.onError(terjemahkanGalatKeuangan(err))
  );

  const unsubLab = onSnapshot(
    labQuery,
    (snap) => callbacks.onLaboratorium(snap.docs.map(dariDokumenLab)),
    (err) => callbacks.onError(terjemahkanGalatKeuangan(err))
  );

  return () => {
    unsubPembayaranLunas();
    unsubDenda();
    unsubSesi();
    unsubLab();
  };
}

/** Mengambil ulang seluruh sumber data catatan denda saat Aslab melakukan pull-to-refresh di tab Kelola -> Denda. */
export async function muatSnapshotCatatanDendaLengkap(): Promise<{
  daftarDenda: TagihanDenda[];
  daftarPembayaranLunas: RiwayatPembayaran[];
  daftarSesi: Sesi[];
  daftarLab: Laboratorium[];
}> {
  const firestore = pastikanDb();
  const [pembayaranLunas, dendaSnap, sesiSnap, labSnap] = await Promise.all([
    muatSnapshotPembayaranTerverifikasi(),
    getDocs(query(collection(firestore, COLLECTIONS.DENDA), orderBy('createdAtIso', 'desc'))),
    getDocs(query(collection(firestore, COLLECTIONS.SESI))),
    getDocs(query(collection(firestore, COLLECTIONS.LABORATORIUM), orderBy('nama', 'asc'))),
  ]);

  return {
    daftarDenda: dendaSnap.docs.map(dariDokumenDenda),
    daftarPembayaranLunas: pembayaranLunas,
    daftarSesi: sesiSnap.docs.map(dariDokumenSesi),
    daftarLab: labSnap.docs.map(dariDokumenLab),
  };
}
