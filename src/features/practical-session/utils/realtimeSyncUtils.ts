import type { CatatanPresensi } from '../../../constants/presensiStore';
import type { PengajuanIzin, Sesi } from '../../../constants/types';

/** Batas maksimum sesi aktif yang dipantau hitungan hadirnya secara bersamaan di Dashboard. */
export const MAKS_SESI_AKTIF_LISTENER = 5;

/** Batas maksimum sesi terbuka/mendatang yang dipantau izin pending-nya (2 chunk x 10 ID). */
export const MAKS_SESI_IZIN_LISTENER = 20;

/** Memecah daftar ID menjadi chunk berukuran maks `ukuran` (batas klausa Firestore `in` = 10/30). */
export function potongChunkIds(ids: readonly string[], ukuran = 10): string[][] {
  const unik = Array.from(new Set(ids.filter((id) => id.trim().length > 0)));
  const hasil: string[][] = [];
  for (let i = 0; i < unik.length; i += ukuran) {
    hasil.push(unik.slice(i, i + ukuran));
  }
  return hasil;
}

/**
 * Memilih daftar ID sesi yang paling relevan untuk listener real-time berbiaya rendah:
 * - `sesiAktifIds`: hanya sesi yang sedang `dibuka` (maks 5 sesi).
 * - `sesiPantauIzinIds`: sesi `dibuka` & `belum_dibuka` (maks 20 sesi).
 */
export function pilihSesiUntukListenerAktif(daftarSesi: readonly Sesi[]): {
  sesiAktifIds: string[];
  sesiPantauIzinIds: string[];
} {
  const dibuka: string[] = [];
  const mendatang: string[] = [];

  for (const s of daftarSesi) {
    if (s.status === 'dibuka') {
      dibuka.push(s.id);
    } else if (s.status === 'belum_dibuka') {
      mendatang.push(s.id);
    }
  }

  return {
    sesiAktifIds: dibuka.slice(0, MAKS_SESI_AKTIF_LISTENER),
    sesiPantauIzinIds: [...dibuka, ...mendatang].slice(0, MAKS_SESI_IZIN_LISTENER),
  };
}

/** Membuat sidik jari ringan satu sesi untuk mendeteksi apakah payload benar-benar berubah. */
export function sidikJariSesi(s: Sesi): string {
  return [
    s.id,
    s.status,
    s.nama,
    s.kelas,
    s.ruang,
    s.laboratoriumId ?? '',
    s.waktuMulai,
    s.waktuSelesai,
    s.jumlahPeserta,
    s.catatan ?? '',
    s.dibukaPada ?? '',
    s.ditutupPada ?? '',
  ].join('|');
}

export function apakahDaftarSesiSama(a: readonly Sesi[], b: readonly Sesi[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (sidikJariSesi(a[i]) !== sidikJariSesi(b[i])) return false;
  }
  return true;
}

export function sidikJariPresensi(p: CatatanPresensi): string {
  return [
    p.id ?? '',
    p.sesiId,
    p.praktikanId,
    p.status,
    p.terlambat ? '1' : '0',
    p.menitTerlambat ?? 0,
    p.waktuKehadiran,
    p.tagihanDendaId ?? '',
  ].join('|');
}

export function apakahDaftarPresensiSama(
  a: readonly CatatanPresensi[],
  b: readonly CatatanPresensi[]
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (sidikJariPresensi(a[i]) !== sidikJariPresensi(b[i])) return false;
  }
  return true;
}

export function sidikJariIzin(i: PengajuanIzin): string {
  return [
    i.id,
    i.sesiId,
    i.praktikanId,
    i.status,
    i.alasan,
    i.diprosesOleh ?? '',
    i.diprosesPada ?? '',
  ].join('|');
}

export function apakahDaftarIzinSama(
  a: readonly PengajuanIzin[],
  b: readonly PengajuanIzin[]
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (sidikJariIzin(a[i]) !== sidikJariIzin(b[i])) return false;
  }
  return true;
}

export function apakahRecordAngkaSama(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}
