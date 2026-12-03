import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { COLLECTIONS, db, isFirebaseConfigured } from '../../../config/firebase';
import { pesanFirestore } from '../../../constants/sesiFirestore';
import type { Anggota, DataSesi, Laboratorium, Sesi, StatusSesi } from '../../../constants/types';
import type { AsprakLabAssignment, AsprakScheduleSnapshotMeta } from '../types';
import { apakahSesiTanggungJawabAsprak } from '../utils/asprakResponsibilityUtils';
import { apakahDaftarSesiSama, sidikJariSesi } from '../utils/realtimeSyncUtils';

function pastikanFirestoreSiap() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Konfigurasi Firebase belum tersedia.');
  }
  return db;
}

function bersihkanUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

function petakanDokumenSesi(d: QueryDocumentSnapshot<DocumentData>): Sesi {
  const x = d.data();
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
    status: (x.status as StatusSesi) ?? 'belum_dibuka',
    jumlahPeserta: Number(x.jumlahPeserta ?? 0),
    catatan: x.catatan ? String(x.catatan) : undefined,
    dibukaPada: x.dibukaPada ? String(x.dibukaPada) : undefined,
    ditutupPada: x.ditutupPada ? String(x.ditutupPada) : undefined,
  };
}

function petakanDokumenAnggota(d: QueryDocumentSnapshot<DocumentData>): Anggota {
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

function petakanDokumenLaboratorium(d: QueryDocumentSnapshot<DocumentData>): Laboratorium {
  const x = d.data();
  return {
    id: d.id,
    nama: String(x.nama ?? ''),
    kode: String(x.kode ?? ''),
    gedung: String(x.gedung ?? ''),
    lantai: x.lantai ?? 1,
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
 * Berlangganan daftar sesi praktikum HANYA pada laboratorium dan kelas yang menjadi
 * tanggung jawab Asprak, difilter langsung di level query Firestore (FR-11).
 */
export function langgananSesiTanggungJawabAsprak(
  penugasan: readonly AsprakLabAssignment[],
  callbacks: {
    onData: (daftarSesi: Sesi[], meta: AsprakScheduleSnapshotMeta) => void;
    onError: (pesanError: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  if (penugasan.length === 0) {
    callbacks.onData([], { dariCache: false, tertundaIds: new Set() });
    return () => {};
  }

  const firestore = db;
  const hasilPerKey = new Map<string, Sesi[]>();
  const dariCachePerKey = new Map<string, boolean>();
  const tertundaPerKey = new Map<string, Set<string>>();
  const sudahMuatKey = new Set<string>();
  let dihentikan = false;
  let lastDaftar: Sesi[] | null = null;
  let lastDariCache: boolean | null = null;
  let lastTertundaKey = '';

  const pancarkanGabungan = () => {
    if (dihentikan || sudahMuatKey.size < penugasan.length) return;

    const sesiUnikMap = new Map<string, Sesi>();
    for (const batch of hasilPerKey.values()) {
      for (const s of batch) {
        sesiUnikMap.set(s.id, s);
      }
    }

    const daftarGabungan = Array.from(sesiUnikMap.values()).sort((a, b) =>
      a.id.localeCompare(b.id)
    );
    const semuaDariCache = Array.from(dariCachePerKey.values()).some(Boolean);
    const gabunganTertunda = new Set<string>();
    for (const setIds of tertundaPerKey.values()) {
      for (const id of setIds) gabunganTertunda.add(id);
    }
    const tertundaKey = Array.from(gabunganTertunda).sort().join(',');

    // FR-13: Hindari render ulang / flicker saat snapshot server identik dengan cache lokal.
    if (
      lastDaftar !== null &&
      lastDariCache === semuaDariCache &&
      lastTertundaKey === tertundaKey &&
      apakahDaftarSesiSama(lastDaftar, daftarGabungan)
    ) {
      return;
    }

    lastDaftar = daftarGabungan;
    lastDariCache = semuaDariCache;
    lastTertundaKey = tertundaKey;

    callbacks.onData(daftarGabungan, {
      dariCache: semuaDariCache,
      tertundaIds: gabunganTertunda,
    });
  };

  const unsubs = penugasan.map((tugas) => {
    const constraints: QueryConstraint[] = [
      where('laboratoriumId', '==', tugas.laboratoriumId),
    ];
    if (!tugas.semuaKelasDiLab && tugas.kelas) {
      constraints.push(where('kelas', '==', tugas.kelas));
    }

    const q = query(collection(firestore, COLLECTIONS.SESI), ...constraints);
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (dihentikan) return;
        hasilPerKey.set(tugas.key, snap.docs.map(petakanDokumenSesi));
        dariCachePerKey.set(tugas.key, snap.metadata.fromCache);
        tertundaPerKey.set(
          tugas.key,
          new Set(snap.docs.filter((d) => d.metadata.hasPendingWrites).map((d) => d.id))
        );
        sudahMuatKey.add(tugas.key);
        pancarkanGabungan();
      },
      (err) => {
        if (dihentikan) return;
        callbacks.onError(pesanFirestore(err));
      }
    );
  });

  return () => {
    dihentikan = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

/**
 * Berlangganan daftar anggota praktikan (`role == 'praktikan'`) HANYA pada laboratorium
 * dan kelas yang menjadi tanggung jawab Asprak di level query Firestore (FR-11).
 */
export function langgananRosterPraktikanAsprak(
  penugasan: readonly AsprakLabAssignment[],
  callbacks: {
    onData: (daftarPraktikan: Anggota[]) => void;
    onError: (pesanError: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  if (penugasan.length === 0) {
    callbacks.onData([]);
    return () => {};
  }

  const firestore = db;
  const hasilPerKey = new Map<string, Anggota[]>();
  const sudahMuatKey = new Set<string>();
  let dihentikan = false;

  const pancarkanGabungan = () => {
    if (dihentikan || sudahMuatKey.size < penugasan.length) return;
    const unikMap = new Map<string, Anggota>();
    for (const batch of hasilPerKey.values()) {
      for (const a of batch) {
        unikMap.set(a.id, a);
      }
    }
    callbacks.onData(Array.from(unikMap.values()));
  };

  const unsubs = penugasan.map((tugas) => {
    const constraints: QueryConstraint[] = [
      where('laboratoriumId', '==', tugas.laboratoriumId),
      where('role', '==', 'praktikan'),
    ];
    if (!tugas.semuaKelasDiLab && tugas.kelas) {
      constraints.push(where('kelas', '==', tugas.kelas));
    }

    const q = query(collection(firestore, COLLECTIONS.ANGGOTA), ...constraints);
    return onSnapshot(
      q,
      (snap) => {
        if (dihentikan) return;
        hasilPerKey.set(tugas.key, snap.docs.map(petakanDokumenAnggota));
        sudahMuatKey.add(tugas.key);
        pancarkanGabungan();
      },
      (err) => {
        if (dihentikan) return;
        callbacks.onError(pesanFirestore(err));
      }
    );
  });

  return () => {
    dihentikan = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

/**
 * Berlangganan SATU dokumen sesi praktikum secara real-time (dipakai layar detail sesi Asprak).
 * Listener hanya dipasang pada dokumen yang sedang dilihat, bukan seluruh koleksi.
 */
export function langgananDetailSesiAsprak(
  sesiId: string,
  callbacks: {
    onData: (sesi: Sesi | null, meta: { dariCache: boolean; tertunda: boolean }) => void;
    onError: (pesanError: string) => void;
  }
): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  let lastSignature = '';
  return onSnapshot(
    doc(db, COLLECTIONS.SESI, sesiId),
    { includeMetadataChanges: true },
    (snap) => {
      const meta = { dariCache: snap.metadata.fromCache, tertunda: snap.metadata.hasPendingWrites };
      const sesi = snap.exists()
        ? petakanDokumenSesi(snap as QueryDocumentSnapshot<DocumentData>)
        : null;
      const sig = `${sesi ? sidikJariSesi(sesi) : 'NULL'}#${meta.dariCache ? 1 : 0}#${meta.tertunda ? 1 : 0}`;
      if (sig === lastSignature) return;
      lastSignature = sig;
      callbacks.onData(sesi, meta);
    },
    (err) => callbacks.onError(pesanFirestore(err))
  );
}

/** Berlangganan daftar master laboratorium secara real-time untuk informasi lokasi & radius sesi. */
export function langgananMasterLaboratoriumAsprak(callbacks: {
  onData: (daftarLab: Laboratorium[]) => void;
  onError: (pesanError: string) => void;
}): () => void {
  if (!isFirebaseConfigured || !db) {
    callbacks.onError('Konfigurasi Firebase belum tersedia.');
    return () => {};
  }

  const q = query(collection(db, COLLECTIONS.LABORATORIUM), orderBy('nama', 'asc'));
  return onSnapshot(
    q,
    (snap) => callbacks.onData(snap.docs.map(petakanDokumenLaboratorium)),
    (err) => callbacks.onError(pesanFirestore(err))
  );
}

/** Membuat jadwal sesi baru dengan validasi tanggung jawab lab & kelas Asprak (FR-11). */
export async function tambahSesiTanggungJawabAsprak(
  data: DataSesi,
  penugasan: readonly AsprakLabAssignment[]
): Promise<string> {
  const firestore = pastikanFirestoreSiap();

  if (!data.laboratoriumId?.trim()) {
    throw new Error('Pilih laboratorium yang menjadi tanggung jawabmu terlebih dahulu.');
  }

  if (!apakahSesiTanggungJawabAsprak(data, penugasan)) {
    throw new Error('Kamu hanya dapat membuat sesi untuk laboratorium dan kelas yang menjadi tanggung jawabmu.');
  }

  try {
    const payload = bersihkanUndefined({
      ...data,
      kelas: data.kelas.trim().toUpperCase(),
      ruang: data.ruang.trim(),
      status: 'belum_dibuka',
      createdAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(firestore, COLLECTIONS.SESI), payload);
    return ref.id;
  } catch (err) {
    throw new Error(pesanFirestore(err));
  }
}

/** Memperbarui metadata jadwal sesi dengan validasi tanggung jawab Asprak (FR-11). */
export async function ubahSesiTanggungJawabAsprak(
  sesiId: string,
  data: Partial<DataSesi>,
  penugasan: readonly AsprakLabAssignment[]
): Promise<void> {
  const firestore = pastikanFirestoreSiap();

  if (
    data.laboratoriumId !== undefined &&
    data.kelas !== undefined &&
    !apakahSesiTanggungJawabAsprak(
      { laboratoriumId: data.laboratoriumId, kelas: data.kelas },
      penugasan
    )
  ) {
    throw new Error('Sesi hanya dapat dipindahkan ke laboratorium dan kelas tanggung jawabmu.');
  }

  try {
    const payload = bersihkanUndefined({
      ...data,
      ...(data.kelas !== undefined ? { kelas: data.kelas.trim().toUpperCase() } : {}),
      ...(data.ruang !== undefined ? { ruang: data.ruang.trim() } : {}),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(firestore, COLLECTIONS.SESI, sesiId), payload);
  } catch (err) {
    throw new Error(pesanFirestore(err));
  }
}

/** Menghapus sesi praktikum di bawah tanggung jawab Asprak. */
export async function hapusSesiTanggungJawabAsprak(sesiId: string): Promise<void> {
  const firestore = pastikanFirestoreSiap();
  try {
    await deleteDoc(doc(firestore, COLLECTIONS.SESI, sesiId));
  } catch (err) {
    throw new Error(pesanFirestore(err));
  }
}
