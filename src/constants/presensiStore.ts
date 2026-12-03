import { useEffect, useSyncExternalStore } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { auth, COLLECTIONS, db, isFirebaseConfigured } from '../config/firebase';
import {
  bangunDataTagihanDenda,
  buatIdTagihanDenda,
  DEFAULT_GRACE_PERIOD_MENIT,
  hitungStatusKeterlambatan,
  upsertTagihanLokal,
} from './dendaStore';
import { hitungJarakMeter } from './laboratorium';
import type { Pengguna, Sesi, TagihanDenda } from './types';
import { tampilkanNotifikasiLokal } from '../services/notificationService';
import { kirimNotifTagihanBaru } from '../services/paymentService';

export interface InfoLokasiPresensi {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  jarakMeter: number;
  radiusMeter: number;
  labId?: string;
  namaLab?: string;
}

export interface CatatanPresensi {
  /** Deterministic ID: `${sesiId}_${praktikanId}` */
  id?: string;
  sesiId: string;
  namaSesi: string;
  kelas: string;
  praktikanId: string;
  namaPraktikan: string;
  nimPraktikan?: string;
  tanggal: string; // contoh: "Kamis, 15 Okt 2026"
  waktuKehadiran: string; // contoh: "08.10.25"
  createdAtIso?: string;
  status: 'HADIR';
  /** ID laboratorium tempat presensi dilakukan (FR-18). */
  labId?: string;
  lokasi?: InfoLokasiPresensi;
  /** Jarak perangkat ke laboratorium saat presensi (meter). */
  jarakMeter?: number;
  /** true jika hadir melewati batas toleransi (grace period) laboratorium (FR-14). */
  terlambat?: boolean;
  menitTerlambat?: number;
  /** ID tagihan denda terkait bila presensi terlambat (FR-15). */
  tagihanDendaId?: string;
}

export interface HasilSubmitPresensi {
  ok: boolean;
  data?: CatatanPresensi;
  tagihanDenda?: TagihanDenda;
  error?: string;
}

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Membentuk ID dokumen deterministik untuk mencegah duplikasi presensi pada sesi yang sama. */
export function buatIdPresensi(sesiId: string, praktikanId: string): string {
  return `${sesiId.trim()}_${praktikanId.trim()}`;
}

export function formatJamPresensi(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
}

export function formatTanggalPresensi(d: Date): string {
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
}

// Cache dalam memori yang disinkronkan dari Firestore secara real-time
export const presensiStore: CatatanPresensi[] = [];

let presensiSnapshot: CatatanPresensi[] = [...presensiStore];
const listeners = new Set<() => void>();
const inFlightKeys = new Set<string>();

export function emitPresensi() {
  presensiSnapshot = [...presensiStore];
  listeners.forEach((l) => l());
}

export function subscribePresensi(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPresensiSnapshot(): CatatanPresensi[] {
  return presensiSnapshot;
}

/** Galat dengan pesan yang siap ditampilkan ke praktikan. */
class GalatPresensi extends Error {}

/** Firestore menolak nilai `undefined`, jadi field kosong dibuang sebelum disimpan. */
function bersihkan<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/**
 * FR-07 & FR-18: mencatat presensi di dalam transaksi Firestore.
 * Di dalam transaksi diperiksa ulang: sesi sedang dibuka, belum pernah presensi, dan jarak ke
 * laboratorium dihitung dari koordinat laboratorium di server (bukan angka dari tampilan).
 */
export async function submitPresensi(params: {
  sesi: Sesi | undefined;
  praktikan: Pengguna | undefined;
  lokasi?: InfoLokasiPresensi;
  requireLokasi?: boolean;
}): Promise<HasilSubmitPresensi> {
  const { sesi, praktikan, lokasi, requireLokasi = true } = params;

  if (!sesi || !sesi.id?.trim()) return { ok: false, error: 'Sesi praktikum tidak ditemukan.' };
  if (!praktikan || !praktikan.id?.trim() || praktikan.role !== 'praktikan') {
    return { ok: false, error: 'Akun tidak dikenali sebagai praktikan.' };
  }
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Firebase belum dikonfigurasi. Periksa file .env.' };
  }
  if (!auth?.currentUser || auth.currentUser.uid !== praktikan.id) {
    return { ok: false, error: 'Sesi login tidak ditemukan. Silakan login kembali.' };
  }
  if (sesi.status !== 'dibuka') {
    return {
      ok: false,
      error:
        sesi.status === 'belum_dibuka'
          ? 'Presensi belum dapat dilakukan karena sesi belum dibuka oleh asprak.'
          : 'Presensi ditolak karena sesi praktikum telah ditutup.',
    };
  }
  if (requireLokasi && !lokasi) {
    return { ok: false, error: 'Lokasi perangkat tidak dapat diperoleh. Pastikan GPS dan izin lokasi aktif.' };
  }

  const uid = auth.currentUser.uid;
  const docId = buatIdPresensi(sesi.id, uid);
  if (inFlightKeys.has(docId)) return { ok: false, error: 'Permintaan presensi sedang diproses.' };
  if (cekSudahPresensi(sesi.id, uid)) return { ok: false, error: 'Kamu sudah tercatat hadir pada sesi ini.' };

  inFlightKeys.add(docId);
  try {
    const firestoreDb = db;
    const now = new Date();
    const dendaId = buatIdTagihanDenda(sesi.id, uid);
    let hasil!: CatatanPresensi;
    let tagihanBaru: TagihanDenda | undefined;
    let tagihanBaruDibuat = false;

    await runTransaction(firestoreDb, async (tx) => {
      const sesiRef = doc(firestoreDb, COLLECTIONS.SESI, sesi.id);
      const presensiRef = doc(firestoreDb, COLLECTIONS.PRESENSI, docId);
      const izinRef = doc(firestoreDb, COLLECTIONS.IZIN, docId);
      const dendaRef = doc(firestoreDb, COLLECTIONS.DENDA, dendaId);

      const [sesiSnap, presensiSnap, izinSnap, dendaSnap] = await Promise.all([
        tx.get(sesiRef),
        tx.get(presensiRef),
        tx.get(izinRef),
        tx.get(dendaRef),
      ]);

      if (!sesiSnap.exists()) throw new GalatPresensi('Sesi praktikum tidak ditemukan di server.');
      const dataSesi = sesiSnap.data();
      if (dataSesi.status !== 'dibuka') throw new GalatPresensi('Presensi ditolak karena sesi di server tidak sedang dibuka.');
      if (presensiSnap.exists()) throw new GalatPresensi('Kamu sudah melakukan presensi pada sesi ini.');

      // FR-16: Praktikan dengan izin disetujui berstatus excused absence dan tidak dapat diubah menjadi hadir.
      if (izinSnap.exists() && izinSnap.data()?.status === 'disetujui') {
        throw new GalatPresensi(
          'Izin ketidakhadiranmu pada sesi ini sudah disetujui oleh asprak (excused absence). Kamu tidak perlu presensi dan dibebaskan dari denda.'
        );
      }

      // Koordinat, radius, grace period, dan nominal denda diambil dari dokumen laboratorium (FR-02, FR-14, FR-15).
      const labId: string | undefined = dataSesi.laboratoriumId ? String(dataSesi.laboratoriumId) : undefined;
      let infoLokasi: InfoLokasiPresensi | undefined;
      let grace =
        typeof dataSesi.gracePeriodMenit === 'number'
          ? dataSesi.gracePeriodMenit
          : sesi.gracePeriodMenit ?? DEFAULT_GRACE_PERIOD_MENIT;
      let nominalDendaLab: number | undefined =
        typeof dataSesi.nominalDenda === 'number' && dataSesi.nominalDenda > 0
          ? dataSesi.nominalDenda
          : sesi.nominalDenda;

      if (labId) {
        const labSnap = await tx.get(doc(firestoreDb, COLLECTIONS.LABORATORIUM, labId));
        if (labSnap.exists()) {
          const lab = labSnap.data();
          if (typeof lab.gracePeriodMinutes === 'number' && Number.isFinite(lab.gracePeriodMinutes)) {
            grace = lab.gracePeriodMinutes;
          }
          if (typeof lab.nominalDenda === 'number' && lab.nominalDenda > 0) {
            nominalDendaLab = lab.nominalDenda;
          }
          if (lokasi) {
            const jarak = hitungJarakMeter(lokasi.latitude, lokasi.longitude, Number(lab.latitude), Number(lab.longitude));
            const radius = Number(lab.radius ?? 25);
            if (jarak > radius) {
              throw new GalatPresensi(
                `Presensi ditolak karena kamu berada di luar radius laboratorium (${jarak} m dari titik lab, radius ${radius} m).`
              );
            }
            infoLokasi = bersihkan({
              latitude: lokasi.latitude,
              longitude: lokasi.longitude,
              accuracy: typeof lokasi.accuracy === 'number' ? lokasi.accuracy : undefined,
              jarakMeter: jarak,
              radiusMeter: radius,
              labId,
              namaLab: String(lab.nama ?? ''),
            }) as InfoLokasiPresensi;
          }
        } else if (requireLokasi) {
          throw new GalatPresensi('Data laboratorium sesi ini tidak ditemukan. Hubungi asprak.');
        }
      } else if (requireLokasi) {
        throw new GalatPresensi('Sesi ini belum dikaitkan dengan laboratorium, sehingga lokasi tidak dapat diperiksa.');
      }

      // FR-14: Hitung status keterlambatan dengan presisi milidetik (<= grace = tepat waktu, > grace = terlambat).
      const validasiLate = hitungStatusKeterlambatan(String(dataSesi.waktuMulai ?? sesi.waktuMulai), now, {
        gracePeriodMinutes: grace,
        nominalDenda: nominalDendaLab,
      });

      const namaSesiFinal = String(dataSesi.nama ?? sesi.nama);
      const kelasFinal = String(dataSesi.kelas ?? sesi.kelas);
      let tagihanDendaId: string | undefined;

      // FR-15: Buat 1 tagihan denda atomik & idempoten jika presensi terlambat (mencegah tagihan ganda).
      if (validasiLate.isTerlambat) {
        tagihanDendaId = dendaId;
        if (!dendaSnap.exists()) {
          tagihanBaru = bangunDataTagihanDenda({
            sesiId: sesi.id,
            namaSesi: namaSesiFinal,
            kelas: kelasFinal,
            praktikanId: uid,
            namaPraktikan: praktikan.nama,
            nimPraktikan: praktikan.nim ?? '',
            presensiId: docId,
            menitKeterlambatan: validasiLate.menitKeterlambatan,
            gracePeriodMenit: validasiLate.gracePeriodDigunakan,
            nominal: validasiLate.nominalDenda,
            now,
          });
          tx.set(dendaRef, { ...tagihanBaru, createdAt: serverTimestamp() });
          tagihanBaruDibuat = true;
        } else {
          tagihanBaru = { ...(dendaSnap.data() as TagihanDenda), id: dendaSnap.id };
        }
      }

      hasil = bersihkan({
        id: docId,
        sesiId: sesi.id,
        namaSesi: namaSesiFinal,
        kelas: kelasFinal,
        praktikanId: uid,
        namaPraktikan: praktikan.nama,
        nimPraktikan: praktikan.nim ?? '',
        tanggal: formatTanggalPresensi(now),
        waktuKehadiran: formatJamPresensi(now),
        createdAtIso: now.toISOString(),
        status: 'HADIR' as const,
        labId,
        lokasi: infoLokasi,
        jarakMeter: infoLokasi?.jarakMeter,
        terlambat: validasiLate.isTerlambat,
        menitTerlambat: validasiLate.menitKeterlambatan,
        tagihanDendaId,
      }) as CatatanPresensi;

      tx.set(presensiRef, { ...hasil, createdAt: serverTimestamp() });
    });

    presensiStore.unshift(hasil);
    emitPresensi();
    if (tagihanBaru) {
      upsertTagihanLokal(tagihanBaru);
      if (tagihanBaruDibuat) {
        void tampilkanNotifikasiLokal({
          title: 'Tagihan denda baru dibuat',
          body: `Terlambat ${tagihanBaru.menitKeterlambatan} menit pada ${tagihanBaru.namaSesi}. Tagihan Rp ${tagihanBaru.nominal.toLocaleString('id-ID')} siap dibayar.`,
          data: { tipe: 'tagihan_baru', tagihanId: tagihanBaru.id },
        });
        void kirimNotifTagihanBaru(tagihanBaru.id);
      }
    }
    return { ok: true, data: hasil, tagihanDenda: tagihanBaru };
  } catch (err: unknown) {
    if (err instanceof GalatPresensi) return { ok: false, error: err.message };
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code.includes('permission-denied')) {
      return { ok: false, error: 'Presensi ditolak server: sesi tidak dibuka, lokasi di luar radius, atau kamu sudah presensi.' };
    }
    if (code.includes('unavailable') || code.includes('deadline-exceeded')) {
      return { ok: false, error: 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.' };
    }
    return { ok: false, error: 'Gagal menyimpan presensi ke server. Silakan coba lagi.' };
  } finally {
    inFlightKeys.delete(docId);
  }
}

// Helper untuk mengecek apakah praktikan sudah presensi di sesi tertentu
export function cekSudahPresensi(sesiId: string, praktikanId: string): CatatanPresensi | undefined {
  const docId = buatIdPresensi(sesiId, praktikanId);
  return presensiStore.find(
    (p) =>
      buatIdPresensi(p.sesiId, p.praktikanId) === docId ||
      (p.sesiId === sesiId && p.praktikanId === praktikanId)
  );
}

// Helper untuk mengambil seluruh riwayat presensi praktikan tertentu
export function getRiwayatPraktikan(praktikanId: string): CatatanPresensi[] {
  return presensiStore.filter((p) => p.praktikanId === praktikanId);
}

function apakahCatatanPresensiSama(a: CatatanPresensi, b: CatatanPresensi): boolean {
  return (
    a.id === b.id &&
    a.status === b.status &&
    Boolean(a.terlambat) === Boolean(b.terlambat) &&
    (a.menitTerlambat ?? 0) === (b.menitTerlambat ?? 0) &&
    a.waktuKehadiran === b.waktuKehadiran &&
    (a.tagihanDendaId ?? '') === (b.tagihanDendaId ?? '')
  );
}

/** Hook reaktif untuk memantau catatan presensi seorang praktikan pada sesi tertentu (FR-13). */
export function usePresensiPraktikanSesi(
  sesiId: string | undefined,
  praktikanId: string | undefined
): CatatanPresensi | undefined {
  const list = useSyncExternalStore(subscribePresensi, getPresensiSnapshot, getPresensiSnapshot);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !sesiId || !praktikanId) return;
    const docId = buatIdPresensi(sesiId, praktikanId);
    const ref = doc(db, COLLECTIONS.PRESENSI, docId);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        const existsIdx = presensiStore.findIndex(
          (p) => buatIdPresensi(p.sesiId, p.praktikanId) === docId
        );
        if (!snap.exists()) {
          // FR-13: Jika Asprak membatalkan/menghapus presensi, sinkronkan penghapusan secara real-time.
          if (existsIdx !== -1) {
            presensiStore.splice(existsIdx, 1);
            emitPresensi();
          }
          return;
        }
        const merged: CatatanPresensi = { ...(snap.data() as CatatanPresensi), id: docId };
        if (existsIdx === -1) {
          presensiStore.unshift(merged);
          emitPresensi();
        } else if (!apakahCatatanPresensiSama(presensiStore[existsIdx], merged)) {
          presensiStore[existsIdx] = { ...presensiStore[existsIdx], ...merged };
          emitPresensi();
        }
      },
      (err) => {
        console.warn('[Firestore] Listener presensi error:', err);
      }
    );
    return () => unsubscribe();
  }, [sesiId, praktikanId]);

  if (!sesiId || !praktikanId) return undefined;
  const docId = buatIdPresensi(sesiId, praktikanId);
  return list.find(
    (p) =>
      buatIdPresensi(p.sesiId, p.praktikanId) === docId ||
      (p.sesiId === sesiId && p.praktikanId === praktikanId)
  );
}

/** Hook reaktif untuk memantau seluruh daftar riwayat presensi milik seorang praktikan (FR-13). */
export function useRiwayatPraktikan(praktikanId: string): CatatanPresensi[] {
  const list = useSyncExternalStore(subscribePresensi, getPresensiSnapshot, getPresensiSnapshot);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !praktikanId) return;
    const q = query(
      collection(db, COLLECTIONS.PRESENSI),
      where('praktikanId', '==', praktikanId)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        let changed = false;
        snap.docChanges().forEach((change) => {
          const data = change.doc.data() as CatatanPresensi;
          const docId = change.doc.id || buatIdPresensi(data.sesiId, data.praktikanId);
          const idx = presensiStore.findIndex(
            (p) => buatIdPresensi(p.sesiId, p.praktikanId) === docId
          );

          if (change.type === 'removed') {
            if (idx !== -1) {
              presensiStore.splice(idx, 1);
              changed = true;
            }
            return;
          }

          const merged: CatatanPresensi = { ...data, id: docId };
          if (idx === -1) {
            presensiStore.unshift(merged);
            changed = true;
          } else if (!apakahCatatanPresensiSama(presensiStore[idx], merged)) {
            presensiStore[idx] = { ...presensiStore[idx], ...merged };
            changed = true;
          }
        });
        if (changed) emitPresensi();
      },
      (err) => {
        console.warn('[Firestore] Listener riwayat presensi error:', err);
      }
    );
    return () => unsubscribe();
  }, [praktikanId]);

  return list.filter((p) => p.praktikanId === praktikanId);
}

/** Mengosongkan cache lokal (dipanggil saat logout agar data pengguna lain tidak tersisa). */
export function bersihkanPresensiLokal() {
  presensiStore.splice(0, presensiStore.length);
  emitPresensi();
}
