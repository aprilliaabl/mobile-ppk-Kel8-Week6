
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useEffect, useSyncExternalStore } from 'react';
import { COLLECTIONS, db, isFirebaseConfigured } from '../config/firebase';
import { pesanFirestore } from './sesiFirestore';
import type { DataLaboratorium, Laboratorium } from './types';

let cacheLab: Laboratorium[] = [];
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeLab(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getLabSnapshot() {
  return cacheLab;
}

function dariDoc(d: QueryDocumentSnapshot<DocumentData>): Laboratorium {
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
    deskripsi: x.deskripsi ? String(x.deskripsi) : undefined,
    mataKuliah: x.mataKuliah ? String(x.mataKuliah) : undefined,
    createdAtIso: x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : undefined,
  };
}

export const labAktif = (): boolean => isFirebaseConfigured && !!db;

export function dengarLaboratorium(onData: (list: Laboratorium[]) => void, onError?: (err: Error) => void) {
  if (!labAktif()) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db!, COLLECTIONS.LABORATORIUM), orderBy('nama', 'asc'));

  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map(dariDoc)),
    (err) => {
      console.warn('[Laboratorium] Gagal berlangganan Firestore:', err);
      onError?.(err);
    }
  );
}

export function useLaboratoriumList(): Laboratorium[] {
  useEffect(() => {
    const unsub = dengarLaboratorium((list) => {
      cacheLab = list;
      emitChange();
    });
    return unsub;
  }, []);

  return useSyncExternalStore(subscribeLab, getLabSnapshot, getLabSnapshot);
}

function pastikanAktif() {
  if (!labAktif()) throw new Error('Firebase belum dikonfigurasi. Periksa file .env.');
}

/** Kode laboratorium dinormalkan agar pencarian dan pengecekan duplikasi konsisten. */
export function normalkanKodeLab(kode: string): string {
  return kode.trim().toUpperCase().replace(/\s+/g, '-');
}

/** FR-01 / FR-03: tambah laboratorium. Kode dipakai sebagai ID dokumen sehingga duplikasi tidak mungkin lolos. */
export async function tambahLaboratorium(data: DataLaboratorium): Promise<string> {
  pastikanAktif();
  const kode = normalkanKodeLab(data.kode);
  if (!kode) throw new Error('Kode laboratorium wajib diisi.');
  const ref = doc(db!, COLLECTIONS.LABORATORIUM, kode);
  const [ada, sama] = await Promise.all([
    getDoc(ref),
    getDocs(query(collection(db!, COLLECTIONS.LABORATORIUM), where('kode', '==', kode), limit(1))),
  ]);
  if (ada.exists() || !sama.empty) throw new Error(`Kode ${kode} sudah digunakan laboratorium lain.`);
  await setDoc(ref, {
    ...bersihkanLab(data),
    kode,
    radius: data.radius ?? 25,
    gracePeriodMinutes: data.gracePeriodMinutes ?? 15,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/** FR-01 / FR-02: ubah data atau konfigurasi laboratorium. */
export async function ubahLaboratorium(id: string, data: Partial<DataLaboratorium>): Promise<void> {
  pastikanAktif();
  await updateDoc(doc(db!, COLLECTIONS.LABORATORIUM, id), {
    ...bersihkanLab(data),
    updatedAt: serverTimestamp(),
  });
}

/** Batas aman operasi per writeBatch Firestore (maksimal resmi 500 operasi). */
const MAKS_OPERASI_BATCH = 450;

/** FR-01: hapus laboratorium beserta keanggotaannya. Hanya ditolak bila ada sesi yang sedang berlangsung (`dibuka`). */
export async function hapusLaboratorium(id: string): Promise<void> {
  pastikanAktif();
  const labId = id.trim();
  if (!labId) throw new Error('ID laboratorium tidak valid.');

  const firestore = db!;
  try {
    const sesiSnap = await getDocs(
      query(collection(firestore, COLLECTIONS.SESI), where('laboratoriumId', '==', labId))
    );
    const adaSesiBerlangsung = sesiSnap.docs.some((d) => d.data()?.status === 'dibuka');
    if (adaSesiBerlangsung) {
      throw new Error(
        'Laboratorium tidak dapat dihapus karena masih ada sesi praktikum yang sedang berlangsung. Tutup sesi tersebut terlebih dahulu.'
      );
    }

    const anggota = await getDocs(
      query(collection(firestore, COLLECTIONS.ANGGOTA), where('laboratoriumId', '==', labId))
    );
    const anggotaRefs = anggota.docs.map((d) => d.ref);
    const labRef = doc(firestore, COLLECTIONS.LABORATORIUM, labId);

    if (anggotaRefs.length === 0) {
      const batch = writeBatch(firestore);
      batch.delete(labRef);
      await batch.commit();
      return;
    }

    for (let i = 0; i < anggotaRefs.length; i += MAKS_OPERASI_BATCH) {
      const chunk = anggotaRefs.slice(i, i + MAKS_OPERASI_BATCH);
      const isLastChunk = i + MAKS_OPERASI_BATCH >= anggotaRefs.length;
      const batch = writeBatch(firestore);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      if (isLastChunk) {
        batch.delete(labRef);
      }
      await batch.commit();
    }
  } catch (err) {
    if (err instanceof Error && !('code' in err)) {
      throw err;
    }
    throw new Error(pesanFirestore(err));
  }
}

function bersihkanLab<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}
