import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { COLLECTIONS, db, isFirebaseConfigured } from '../config/firebase';
import { tampilkanNotifikasiLokal } from '../services/notificationService';
import type { RiwayatPembayaran, Sesi, TagihanDenda } from './types';

export const DEFAULT_GRACE_PERIOD_MENIT = 15;
export const DEFAULT_NOMINAL_DENDA = 10000; // Rp 10.000

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatTanggalTagihan(d: Date): string {
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
}

/** Deterministic ID untuk tagihan denda guna mencegah tagihan ganda (Idempotent). */
export function buatIdTagihanDenda(sesiId: string, praktikanId: string): string {
  return `denda_${sesiId.trim()}_${praktikanId.trim()}`;
}

export interface HasilValidasiKeterlambatan {
  isTerlambat: boolean;
  menitKeterlambatan: number;
  gracePeriodDigunakan: number;
  nominalDenda: number;
}

export interface OpsiValidasiKeterlambatan {
  /** Durasi toleransi keterlambatan (menit) dari konfigurasi laboratorium (FR-02 & FR-14). */
  gracePeriodMinutes?: number;
  /** Nominal denda tetap per kejadian keterlambatan dalam Rupiah (FR-15). */
  nominalDenda?: number;
}

/**
 * FR-14: Attendance & Late Validation.
 * Menentukan status keterlambatan berdasarkan waktu mulai sesi, waktu presensi,
 * dan konfigurasi grace period.
 * - Presensi sebelum atau tepat pada akhir masa toleransi (<=) dianggap tepat waktu.
 * - Presensi setelah melewati batas toleransi (>) dinyatakan terlambat.
 */
export function hitungStatusKeterlambatan(
  sesiAtauWaktuMulai: Sesi | string,
  waktuPresensi: Date = new Date(),
  opsi?: OpsiValidasiKeterlambatan
): HasilValidasiKeterlambatan {
  const waktuMulaiStr =
    typeof sesiAtauWaktuMulai === 'string'
      ? sesiAtauWaktuMulai
      : sesiAtauWaktuMulai.waktuMulai;

  const graceKandidat =
    opsi?.gracePeriodMinutes ??
    (typeof sesiAtauWaktuMulai === 'string' ? undefined : sesiAtauWaktuMulai.gracePeriodMenit) ??
    DEFAULT_GRACE_PERIOD_MENIT;
  const gracePeriod =
    Number.isFinite(graceKandidat) && graceKandidat >= 0
      ? graceKandidat
      : DEFAULT_GRACE_PERIOD_MENIT;

  const nominalKandidat =
    opsi?.nominalDenda ??
    (typeof sesiAtauWaktuMulai === 'string' ? undefined : sesiAtauWaktuMulai.nominalDenda) ??
    DEFAULT_NOMINAL_DENDA;
  const nominal =
    Number.isFinite(nominalKandidat) && nominalKandidat > 0
      ? nominalKandidat
      : DEFAULT_NOMINAL_DENDA;

  const mulai = new Date(waktuMulaiStr);
  if (Number.isNaN(mulai.getTime())) {
    return {
      isTerlambat: false,
      menitKeterlambatan: 0,
      gracePeriodDigunakan: gracePeriod,
      nominalDenda: nominal,
    };
  }

  // Batas akhir masa toleransi tepat waktu (presisi milidetik)
  const batasToleransiMs = mulai.getTime() + gracePeriod * 60 * 1000;
  const lewatMs = waktuPresensi.getTime() - batasToleransiMs;

  const isTerlambat = lewatMs > 0;
  const menitKeterlambatan = isTerlambat ? Math.max(1, Math.ceil(lewatMs / (60 * 1000))) : 0;

  return {
    isTerlambat,
    menitKeterlambatan,
    gracePeriodDigunakan: gracePeriod,
    nominalDenda: nominal,
  };
}

/** Membentuk payload TagihanDenda yang bersih (tanpa field `undefined`) untuk transaksi Firestore. */
export function bangunDataTagihanDenda(params: {
  sesiId: string;
  namaSesi: string;
  kelas: string;
  praktikanId: string;
  namaPraktikan: string;
  nimPraktikan?: string;
  presensiId: string;
  menitKeterlambatan: number;
  gracePeriodMenit?: number;
  nominal?: number;
  now?: Date;
}): TagihanDenda {
  const {
    sesiId,
    namaSesi,
    kelas,
    praktikanId,
    namaPraktikan,
    nimPraktikan,
    presensiId,
    menitKeterlambatan,
    gracePeriodMenit = DEFAULT_GRACE_PERIOD_MENIT,
    nominal = DEFAULT_NOMINAL_DENDA,
    now = new Date(),
  } = params;

  const tagihanId = buatIdTagihanDenda(sesiId, praktikanId);
  const menitFinal = Math.max(1, Math.round(menitKeterlambatan));
  const nominalFinal = Number.isFinite(nominal) && nominal > 0 ? nominal : DEFAULT_NOMINAL_DENDA;

  const base: TagihanDenda = {
    id: tagihanId,
    praktikanId,
    namaPraktikan,
    sesiId,
    namaSesi,
    kelas,
    presensiId,
    nominal: nominalFinal,
    status: 'BELUM_DIBAYAR',
    alasan: `Keterlambatan presensi ${menitFinal} menit melewati batas toleransi ${gracePeriodMenit} menit.`,
    menitKeterlambatan: menitFinal,
    tanggalTagihan: formatTanggalTagihan(now),
    createdAtIso: now.toISOString(),
  };

  if (nimPraktikan) {
    base.nimPraktikan = nimPraktikan;
  }

  return base;
}

// In-Memory Store & Cache
export const tagihanStore: TagihanDenda[] = [];
let tagihanSnapshot: TagihanDenda[] = [];
const listeners = new Set<() => void>();

export const riwayatPembayaranStore: RiwayatPembayaran[] = [];
let riwayatPembayaranSnapshot: RiwayatPembayaran[] = [];
const riwayatListeners = new Set<() => void>();

function emitTagihan() {
  tagihanSnapshot = [...tagihanStore];
  listeners.forEach((l) => l());
}

function emitRiwayatPembayaran() {
  riwayatPembayaranSnapshot = [...riwayatPembayaranStore];
  riwayatListeners.forEach((l) => l());
}

export function subscribeRiwayatPembayaran(listener: () => void): () => void {
  riwayatListeners.add(listener);
  return () => {
    riwayatListeners.delete(listener);
  };
}

export function getRiwayatPembayaranSnapshot(): RiwayatPembayaran[] {
  return riwayatPembayaranSnapshot;
}

export function subscribeTagihan(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTagihanSnapshot(): TagihanDenda[] {
  return tagihanSnapshot;
}

/** Menyisipkan atau memperbarui 1 item tagihan di cache memori lokal secara idempoten. */
export function upsertTagihanLokal(item: TagihanDenda) {
  const idx = tagihanStore.findIndex((t) => t.id === item.id);
  if (idx === -1) {
    tagihanStore.unshift(item);
  } else {
    tagihanStore[idx] = { ...tagihanStore[idx], ...item };
  }
  emitTagihan();
}

/** Mengosongkan cache lokal tagihan & riwayat pembayaran saat logout agar data akun lama tidak tertinggal. */
export function bersihkanTagihanLokal() {
  tagihanStore.splice(0, tagihanStore.length);
  emitTagihan();
  riwayatPembayaranStore.splice(0, riwayatPembayaranStore.length);
  emitRiwayatPembayaran();
}

/**
 * FR-15 & FR-16: Fine Generation & Management.
 * Membuat tagihan denda baru secara idempotent (anti duplikasi).
 * Menolak pembuatan tagihan apabila praktikan memiliki izin disetujui (excused absence).
 */
export async function buatTagihanDenda(params: {
  sesi: Sesi;
  praktikanId: string;
  namaPraktikan: string;
  nimPraktikan?: string;
  presensiId?: string;
  menitKeterlambatan: number;
  gracePeriodMenit?: number;
  nominal?: number;
}): Promise<TagihanDenda | null> {
  const {
    sesi,
    praktikanId,
    namaPraktikan,
    nimPraktikan,
    presensiId,
    menitKeterlambatan,
    gracePeriodMenit,
    nominal,
  } = params;

  const presensiDocId = presensiId ?? `${sesi.id.trim()}_${praktikanId.trim()}`;
  const dataTagihan = bangunDataTagihanDenda({
    sesiId: sesi.id,
    namaSesi: sesi.nama,
    kelas: sesi.kelas,
    praktikanId,
    namaPraktikan,
    nimPraktikan,
    presensiId: presensiDocId,
    menitKeterlambatan,
    gracePeriodMenit: gracePeriodMenit ?? sesi.gracePeriodMenit ?? DEFAULT_GRACE_PERIOD_MENIT,
    nominal: nominal ?? sesi.nominalDenda ?? DEFAULT_NOMINAL_DENDA,
  });

  if (isFirebaseConfigured && db) {
    try {
      const firestoreDb = db;
      const dendaRef = doc(firestoreDb, COLLECTIONS.DENDA, dataTagihan.id);
      const izinRef = doc(firestoreDb, COLLECTIONS.IZIN, presensiDocId);

      const hasilTxn = await runTransaction(firestoreDb, async (txn) => {
        const [dendaSnap, izinSnap] = await Promise.all([txn.get(dendaRef), txn.get(izinRef)]);

        // FR-16: Praktikan dengan izin disetujui dibebaskan dari denda.
        if (izinSnap.exists() && izinSnap.data()?.status === 'disetujui') {
          return { skippedBecauseExcused: true, existing: null as TagihanDenda | null };
        }

        // FR-15: Cegah tagihan ganda.
        if (dendaSnap.exists()) {
          return {
            skippedBecauseExcused: false,
            existing: { ...(dendaSnap.data() as TagihanDenda), id: dendaSnap.id },
          };
        }

        txn.set(dendaRef, {
          ...dataTagihan,
          createdAt: serverTimestamp(),
        });
        return { skippedBecauseExcused: false, existing: dataTagihan };
      });

      if (hasilTxn.skippedBecauseExcused) {
        return null;
      }

      const finalData = hasilTxn.existing ?? dataTagihan;
      upsertTagihanLokal(finalData);
      return finalData;
    } catch (err) {
      console.warn('[Tagihan] Gagal menyimpan ke Firestore:', err);
      throw err;
    }
  }

  upsertTagihanLokal(dataTagihan);
  return dataTagihan;
}

/**
 * FR-16: Permission & Fine Exemption.
 * Membebaskan denda praktikan yang belum lunas jika pengajuan izin telah disetujui Asprak.
 * Tidak pernah mengubah dokumen presensi.
 */
export async function bebaskanDendaKarenaIzin(sesiId: string, praktikanId: string): Promise<void> {
  const tagihanId = buatIdTagihanDenda(sesiId, praktikanId);
  const alasanPembebasan = 'Izin praktikum telah disetujui oleh Asprak (Excused Absence).';

  if (isFirebaseConfigured && db) {
    try {
      const ref = doc(db, COLLECTIONS.DENDA, tagihanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const statusSaatIni = snap.data()?.status;
        if (statusSaatIni === 'BELUM_DIBAYAR' || statusSaatIni === 'PENDING' || statusSaatIni === 'FAILED') {
          await updateDoc(ref, {
            status: 'DIBEBASKAN',
            alasanPembebasan,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      console.warn('[Tagihan] Gagal update pembebasan izin di Firestore:', err);
    }
  }

  // Update cache lokal bila tagihan ada dan belum lunas
  const idx = tagihanStore.findIndex((t) => t.id === tagihanId);
  if (idx !== -1 && tagihanStore[idx].status !== 'LUNAS') {
    tagihanStore[idx] = {
      ...tagihanStore[idx],
      status: 'DIBEBASKAN',
      alasanPembebasan,
    };
    emitTagihan();
  }
}

/**
 * Hook reaktif untuk memantau daftar tagihan milik praktikan tertentu.
 */
export function useTagihanPraktikan(praktikanId?: string): TagihanDenda[] {
  const list = useSyncExternalStore(subscribeTagihan, getTagihanSnapshot, getTagihanSnapshot);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !praktikanId) return;

    const q = query(
      collection(db, COLLECTIONS.DENDA),
      where('praktikanId', '==', praktikanId)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        let changed = false;
        snap.docChanges().forEach((change) => {
          const item = change.doc.data() as TagihanDenda;
          const docId = change.doc.id || item.id;
          const idx = tagihanStore.findIndex((t) => t.id === docId);

          if (change.type === 'added') {
            if (idx === -1) {
              tagihanStore.unshift({ ...item, id: docId });
            } else {
              tagihanStore[idx] = { ...item, id: docId };
            }
            changed = true;
          } else if (change.type === 'modified') {
            const statusSebelumnya = idx !== -1 ? tagihanStore[idx].status : undefined;
            if (idx !== -1) {
              tagihanStore[idx] = { ...item, id: docId };
            } else {
              tagihanStore.unshift({ ...item, id: docId });
            }
            if (statusSebelumnya && statusSebelumnya !== item.status) {
              if (item.status === 'LUNAS') {
                void tampilkanNotifikasiLokal({
                  title: 'Pembayaran denda berhasil',
                  body: `Tagihan ${item.namaSesi} (Rp ${item.nominal.toLocaleString('id-ID')}) telah lunas.`,
                  data: { tipe: 'pembayaran_lunas', tagihanId: docId },
                });
              } else if (item.status === 'FAILED') {
                void tampilkanNotifikasiLokal({
                  title: 'Pembayaran denda gagal',
                  body: `Pembayaran ${item.namaSesi} (Rp ${item.nominal.toLocaleString('id-ID')}) gagal. Silakan coba lagi.`,
                  data: { tipe: 'pembayaran_gagal', tagihanId: docId },
                });
              } else if (item.status === 'PENDING' && statusSebelumnya === 'BELUM_DIBAYAR') {
                void tampilkanNotifikasiLokal({
                  title: 'Menunggu penyelesaian pembayaran',
                  body: `Transaksi Midtrans untuk ${item.namaSesi} sedang diproses.`,
                  data: { tipe: 'pembayaran_pending', tagihanId: docId },
                });
              }
            }
            changed = true;
          } else if (change.type === 'removed') {
            if (idx !== -1) {
              tagihanStore.splice(idx, 1);
              changed = true;
            }
          }
        });
        if (changed) emitTagihan();
      },
      (err) => {
        console.warn('[Firestore] Listener tagihan denda error:', err);
      }
    );

    return () => unsubscribe();
  }, [praktikanId]);

  return useMemo(
    () => (praktikanId ? list.filter((t) => t.praktikanId === praktikanId) : list),
    [list, praktikanId]
  );
}

/**
 * Hook reaktif untuk memantau tagihan denda pada satu sesi tertentu (integrasi Asprak).
 */
export function useTagihanSesi(sesiId?: string, enabled = true): TagihanDenda[] {
  const list = useSyncExternalStore(subscribeTagihan, getTagihanSnapshot, getTagihanSnapshot);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !sesiId || !enabled) return;

    const q = query(collection(db, COLLECTIONS.DENDA), where('sesiId', '==', sesiId));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        let changed = false;
        snap.docChanges().forEach((change) => {
          const item = change.doc.data() as TagihanDenda;
          const docId = change.doc.id || item.id;
          const idx = tagihanStore.findIndex((t) => t.id === docId);

          if (change.type === 'removed') {
            if (idx !== -1) {
              tagihanStore.splice(idx, 1);
              changed = true;
            }
          } else {
            if (idx === -1) tagihanStore.unshift({ ...item, id: docId });
            else tagihanStore[idx] = { ...item, id: docId };
            changed = true;
          }
        });
        if (changed) emitTagihan();
      },
      (err) => {
        console.warn('[Firestore] Listener tagihan sesi error:', err);
      }
    );

    return () => unsubscribe();
  }, [sesiId, enabled]);

  return useMemo(
    () => (sesiId && enabled ? list.filter((t) => t.sesiId === sesiId) : []),
    [list, sesiId, enabled]
  );
}

/**
 * Hook reaktif untuk seluruh tagihan (untuk Aslab/Asprak melihat rekap keuangan FR-10).
 */
export function useSemuaTagihan(): TagihanDenda[] {
  const list = useSyncExternalStore(subscribeTagihan, getTagihanSnapshot, getTagihanSnapshot);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;

    const q = query(collection(db, COLLECTIONS.DENDA));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        let changed = false;
        snap.docChanges().forEach((change) => {
          const item = change.doc.data() as TagihanDenda;
          const docId = change.doc.id || item.id;
          const idx = tagihanStore.findIndex((t) => t.id === docId);

          if (change.type === 'removed') {
            if (idx !== -1) {
              tagihanStore.splice(idx, 1);
              changed = true;
            }
          } else {
            if (idx === -1) tagihanStore.unshift({ ...item, id: docId });
            else tagihanStore[idx] = { ...item, id: docId };
            changed = true;
          }
        });
        if (changed) emitTagihan();
      },
      (err) => {
        console.warn('[Firestore] Listener semua tagihan error:', err);
      }
    );

    return () => unsubscribe();
  }, []);

  return list;
}

/**
 * FR-18: Hook reaktif untuk riwayat transaksi pembayaran Midtrans milik praktikan.
 */
export function useRiwayatPembayaranPraktikan(praktikanId?: string): RiwayatPembayaran[] {
  const list = useSyncExternalStore(
    subscribeRiwayatPembayaran,
    getRiwayatPembayaranSnapshot,
    getRiwayatPembayaranSnapshot
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !praktikanId) return;

    const q = query(
      collection(db, COLLECTIONS.RIWAYAT_PEMBAYARAN),
      where('praktikanId', '==', praktikanId)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        let changed = false;
        snap.docChanges().forEach((change) => {
          const item = change.doc.data() as RiwayatPembayaran;
          const docId = change.doc.id || item.id;
          const idx = riwayatPembayaranStore.findIndex((r) => r.id === docId);

          if (change.type === 'removed') {
            if (idx !== -1) {
              riwayatPembayaranStore.splice(idx, 1);
              changed = true;
            }
          } else {
            if (idx === -1) riwayatPembayaranStore.unshift({ ...item, id: docId });
            else riwayatPembayaranStore[idx] = { ...item, id: docId };
            changed = true;
          }
        });
        if (changed) emitRiwayatPembayaran();
      },
      (err) => {
        console.warn('[Firestore] Listener riwayat pembayaran error:', err);
      }
    );

    return () => unsubscribe();
  }, [praktikanId]);

  return useMemo(() => {
    const filtered = praktikanId
      ? list.filter((r) => r.praktikanId === praktikanId)
      : list;
    return [...filtered].sort((a, b) =>
      (b.waktuTransaksiIso || b.updatedAtIso || '').localeCompare(
        a.waktuTransaksiIso || a.updatedAtIso || ''
      )
    );
  }, [list, praktikanId]);
}
