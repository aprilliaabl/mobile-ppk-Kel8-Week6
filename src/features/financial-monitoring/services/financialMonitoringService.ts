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
import type { RiwayatPembayaran, StatusTagihanDenda } from '../../../constants/types';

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
  return 'Gagal memuat data keuangan terverifikasi. Silakan coba lagi.';
}

function dariDokumenRiwayatPembayaran(
  d: QueryDocumentSnapshot<DocumentData>
): RiwayatPembayaran {
  const x = d.data();
  const statusMentah = x.status;
  const status: StatusTagihanDenda =
    statusMentah === 'LUNAS' ||
    statusMentah === 'PENDING' ||
    statusMentah === 'FAILED' ||
    statusMentah === 'DIBEBASKAN'
      ? statusMentah
      : 'BELUM_DIBAYAR';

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
    status,
    metodePembayaran: x.metodePembayaran ? String(x.metodePembayaran) : undefined,
    midtransTransactionId: x.midtransTransactionId
      ? String(x.midtransTransactionId)
      : undefined,
    midtransStatus: x.midtransStatus ? String(x.midtransStatus) : undefined,
    snapRedirectUrl: x.snapRedirectUrl ? String(x.snapRedirectUrl) : undefined,
    updatedAtIso: x.updatedAtIso ? String(x.updatedAtIso) : undefined,
  };
}

/**
 * Berlangganan real-time KHUSUS dokumen `riwayatPembayaran` yang telah terverifikasi (`status == 'LUNAS'`).
 * - Dokumen dengan status `BELUM_DIBAYAR`, `PENDING`, `FAILED`, maupun `DIBEBASKAN` tidak pernah diunduh.
 * - Menggunakan composite index `status ASC + updatedAtIso DESC` disertai fallback single-field
 *   `where('status', '==', 'LUNAS')` apabila composite index belum di-deploy ke server Firebase.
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
        // Tetap memfilter ketat `status == 'LUNAS'` pada single-field index bawaan Firestore.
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
