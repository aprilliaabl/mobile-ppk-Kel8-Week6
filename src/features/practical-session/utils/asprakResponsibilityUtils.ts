import type { Anggota, Laboratorium, Sesi } from '../../../constants/types';
import type {
  AsprakClassSummary,
  AsprakLabAssignment,
  AsprakOverviewMetrics,
  WibCalendarDay,
} from '../types';

/** Offset tetap zona waktu Waktu Indonesia Barat (Asia/Jakarta, UTC+7). */
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export const NAMA_BULAN_WIB = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const NAMA_BULAN_SINGKAT_WIB = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const LABEL_HARI_SENIN_AWAL = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'] as const;

export function normalkanKelas(kelas: string | undefined | null): string {
  return (kelas ?? '').trim().toUpperCase();
}

/**
 * Mengekstrak daftar penugasan unik Asprak dari koleksi `keanggotaan` pengguna.
 * Bila seorang Asprak memiliki penugasan level laboratorium (`kelas === ""`), maka penugasan tersebut
 * otomatis mencakup seluruh kelas pada `laboratoriumId` terkait tanpa duplikasi query.
 */
export function ekstrakPenugasanAsprak(keanggotaan: readonly Anggota[]): AsprakLabAssignment[] {
  const labPenuhSet = new Set<string>();
  const kelasPerLabMap = new Map<string, Set<string>>();

  for (const item of keanggotaan) {
    if (item.role !== 'asprak') continue;
    const labId = item.laboratoriumId.trim();
    if (!labId) continue;

    const kelasNorm = normalkanKelas(item.kelas);
    if (!kelasNorm) {
      labPenuhSet.add(labId);
      continue;
    }

    const setKelas = kelasPerLabMap.get(labId) ?? new Set<string>();
    setKelas.add(kelasNorm);
    kelasPerLabMap.set(labId, setKelas);
  }

  const hasil: AsprakLabAssignment[] = [];

  for (const labId of Array.from(labPenuhSet).sort((a, b) => a.localeCompare(b, 'id'))) {
    hasil.push({
      key: `${labId}::*`,
      laboratoriumId: labId,
      kelas: '',
      semuaKelasDiLab: true,
    });
  }

  const sisaLabIds = Array.from(kelasPerLabMap.keys())
    .filter((labId) => !labPenuhSet.has(labId))
    .sort((a, b) => a.localeCompare(b, 'id'));

  for (const labId of sisaLabIds) {
    const daftarKelas = Array.from(kelasPerLabMap.get(labId) ?? []).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
    for (const kelas of daftarKelas) {
      hasil.push({
        key: `${labId}::${kelas}`,
        laboratoriumId: labId,
        kelas,
        semuaKelasDiLab: false,
      });
    }
  }

  return hasil;
}

/** Memeriksa apakah sebuah sesi praktikum berada di bawah tanggung jawab penugasan Asprak (FR-11). */
export function apakahSesiTanggungJawabAsprak(
  sesi: Pick<Sesi, 'laboratoriumId' | 'kelas'>,
  penugasan: readonly AsprakLabAssignment[]
): boolean {
  const labId = (sesi.laboratoriumId ?? '').trim();
  const kelasSesi = normalkanKelas(sesi.kelas);
  if (!labId || !kelasSesi) return false;

  return penugasan.some(
    (p) =>
      p.laboratoriumId === labId &&
      (p.semuaKelasDiLab || p.kelas === kelasSesi)
  );
}

/** Mengurutkan sesi Asprak: `dibuka` terlebih dahulu, lalu `belum_dibuka` terdekat, lalu `ditutup` terbaru. */
export function urutkanSesiAsprak(daftarSesi: readonly Sesi[]): Sesi[] {
  const prioritas = (status: Sesi['status']): number => {
    if (status === 'dibuka') return 0;
    if (status === 'belum_dibuka') return 1;
    return 2;
  };

  return [...daftarSesi].sort((a, b) => {
    const selisihPrioritas = prioritas(a.status) - prioritas(b.status);
    if (selisihPrioritas !== 0) return selisihPrioritas;

    if (a.status === 'ditutup') {
      return b.waktuMulai.localeCompare(a.waktuMulai);
    }
    return a.waktuMulai.localeCompare(b.waktuMulai);
  });
}

/**
 * Menyusun daftar kelas praktikum yang menjadi tanggung jawab Asprak beserta jumlah praktikan
 * terdaftar, lokasi laboratorium, serta statistik sesi per kelas (FR-11).
 */
export function susunDaftarKelasAsprak(
  penugasan: readonly AsprakLabAssignment[],
  daftarLab: readonly Laboratorium[],
  rosterPraktikan: readonly Anggota[],
  daftarSesi: readonly Sesi[]
): AsprakClassSummary[] {
  if (penugasan.length === 0) return [];

  const labMap = new Map<string, Laboratorium>();
  for (const lab of daftarLab) {
    labMap.set(lab.id, lab);
  }

  const praktikanPerKelasMap = new Map<string, Set<string>>();
  for (const anggota of rosterPraktikan) {
    if (anggota.role !== 'praktikan') continue;
    const labId = anggota.laboratoriumId.trim();
    const kelas = normalkanKelas(anggota.kelas);
    if (!labId || !kelas) continue;
    if (!apakahSesiTanggungJawabAsprak({ laboratoriumId: labId, kelas }, penugasan)) continue;

    const key = `${labId}::${kelas}`;
    const setUid = praktikanPerKelasMap.get(key) ?? new Set<string>();
    setUid.add(anggota.userId || anggota.id);
    praktikanPerKelasMap.set(key, setUid);
  }

  const sesiPerKelasMap = new Map<string, Sesi[]>();
  for (const sesi of daftarSesi) {
    const labId = (sesi.laboratoriumId ?? '').trim();
    const kelas = normalkanKelas(sesi.kelas);
    if (!labId || !kelas) continue;
    if (!apakahSesiTanggungJawabAsprak({ laboratoriumId: labId, kelas }, penugasan)) continue;

    const key = `${labId}::${kelas}`;
    const list = sesiPerKelasMap.get(key) ?? [];
    list.push(sesi);
    sesiPerKelasMap.set(key, list);
  }

  const semuaKeySet = new Set<string>();
  for (const p of penugasan) {
    if (!p.semuaKelasDiLab && p.kelas) {
      semuaKeySet.add(`${p.laboratoriumId}::${p.kelas}`);
    }
  }
  for (const key of praktikanPerKelasMap.keys()) {
    semuaKeySet.add(key);
  }
  for (const key of sesiPerKelasMap.keys()) {
    semuaKeySet.add(key);
  }

  const hasil: AsprakClassSummary[] = [];

  for (const key of semuaKeySet) {
    const [laboratoriumId, kelas] = key.split('::');
    if (!laboratoriumId || !kelas) continue;

    const lab = labMap.get(laboratoriumId);
    const sesiKelas = urutkanSesiAsprak(sesiPerKelasMap.get(key) ?? []);
    const sesiDibukaCount = sesiKelas.filter((s) => s.status === 'dibuka').length;
    const sesiMendatangCount = sesiKelas.filter((s) => s.status === 'belum_dibuka').length;
    const sesiSelesaiCount = sesiKelas.filter((s) => s.status === 'ditutup').length;
    const sesiBerikutnya =
      sesiKelas.find((s) => s.status === 'dibuka') ??
      sesiKelas.find((s) => s.status === 'belum_dibuka') ??
      sesiKelas[0] ??
      null;

    const terdaftarCount = praktikanPerKelasMap.get(key)?.size ?? 0;
    const estimasiDariSesi = sesiBerikutnya?.jumlahPeserta ?? 0;

    hasil.push({
      key,
      kelas,
      laboratoriumId,
      namaLab: lab?.nama || sesiBerikutnya?.ruang || laboratoriumId,
      kodeLab: lab?.kode || laboratoriumId,
      gedungLab: lab?.gedung?.trim() || 'Gedung belum diatur',
      radiusMeter: lab?.radius ?? sesiBerikutnya?.radius ?? 25,
      jumlahPraktikanTerdaftar: terdaftarCount > 0 ? terdaftarCount : estimasiDariSesi,
      totalSesi: sesiKelas.length,
      sesiDibukaCount,
      sesiMendatangCount,
      sesiSelesaiCount,
      sesiBerikutnya,
    });
  }

  return hasil.sort((a, b) => {
    if (a.sesiDibukaCount !== b.sesiDibukaCount) {
      return b.sesiDibukaCount - a.sesiDibukaCount;
    }
    const cmpKelas = a.kelas.localeCompare(b.kelas, 'id');
    if (cmpKelas !== 0) return cmpKelas;
    return a.namaLab.localeCompare(b.namaLab, 'id');
  });
}

/** Menghitung metrik ringkasan kelas, laboratorium, praktikan, dan sesi milik Asprak (FR-11). */
export function hitungMetrikOverviewAsprak(
  penugasan: readonly AsprakLabAssignment[],
  daftarKelas: readonly AsprakClassSummary[],
  rosterPraktikan: readonly Anggota[],
  daftarSesi: readonly Sesi[]
): AsprakOverviewMetrics {
  const labSet = new Set<string>();
  for (const p of penugasan) labSet.add(p.laboratoriumId);

  const praktikanUnik = new Set<string>();
  for (const a of rosterPraktikan) {
    if (a.role === 'praktikan') {
      praktikanUnik.add(a.userId || a.id);
    }
  }

  const totalPraktikanTerdaftar =
    praktikanUnik.size > 0
      ? praktikanUnik.size
      : daftarKelas.reduce((total, kelas) => total + kelas.jumlahPraktikanTerdaftar, 0);

  return {
    totalKelas: daftarKelas.length,
    totalLaboratorium: labSet.size,
    totalPraktikanTerdaftar,
    totalSesi: daftarSesi.length,
    sesiDibuka: daftarSesi.filter((s) => s.status === 'dibuka').length,
    sesiMendatang: daftarSesi.filter((s) => s.status === 'belum_dibuka').length,
    sesiSelesai: daftarSesi.filter((s) => s.status === 'ditutup').length,
  };
}

// ---------------------------------------------------------------------------
// Utilitas Kalender WIB (UTC+7) Konsisten untuk Jadwal Asprak
// ---------------------------------------------------------------------------

function geserKeWib(date: Date): Date {
  return new Date(date.getTime() + WIB_OFFSET_MS);
}

function buatTanggalDariKomponenWib(year: number, monthZero: number, day: number): Date {
  // Pukul 12:00 WIB (05:00 UTC) aman dari pergeseran batas hari di zona waktu perangkat mana pun.
  return new Date(Date.UTC(year, monthZero, day, 5, 0, 0));
}

/** Mengubah `Date` atau string ISO ke kunci tanggal kalender WIB `YYYY-MM-DD`. */
export function keKunciTanggalWib(dateAtauIso: Date | string): string {
  const d = typeof dateAtauIso === 'string' ? new Date(dateAtauIso) : dateAtauIso;
  if (Number.isNaN(d.getTime())) return '';
  const wib = geserKeWib(d);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ekstrakKomponenTanggalWib(date: Date): {
  year: number;
  month: number;
  day: number;
  dayIndexMonZero: number;
} {
  const wib = geserKeWib(date);
  const utcDay = wib.getUTCDay();
  return {
    year: wib.getUTCFullYear(),
    month: wib.getUTCMonth(),
    day: wib.getUTCDate(),
    dayIndexMonZero: (utcDay + 6) % 7,
  };
}

export function tambahHariWib(anchor: Date, deltaHari: number): Date {
  const k = ekstrakKomponenTanggalWib(anchor);
  return buatTanggalDariKomponenWib(k.year, k.month, k.day + deltaHari);
}

/** Menghasilkan 7 hari (Senin s/d Minggu) pada minggu kalender WIB dari `anchor`. */
export function dapatkanMingguWib(anchor: Date): WibCalendarDay[] {
  const k = ekstrakKomponenTanggalWib(anchor);
  const seninDay = k.day - k.dayIndexMonZero;

  return Array.from({ length: 7 }, (_, idx) => {
    const d = buatTanggalDariKomponenWib(k.year, k.month, seninDay + idx);
    const komp = ekstrakKomponenTanggalWib(d);
    return {
      dateKey: keKunciTanggalWib(d),
      date: d,
      year: komp.year,
      month: komp.month,
      dayOfMonth: komp.day,
      dayIndexMonZero: idx,
    };
  });
}

/** Menghasilkan grid 42 sel (6 minggu x 7 hari, mulai Senin) pada kalender WIB untuk bulan terkait. */
export function dapatkanGridBulanWib(year: number, monthZero: number): WibCalendarDay[] {
  const awalBulan = buatTanggalDariKomponenWib(year, monthZero, 1);
  const kompAwal = ekstrakKomponenTanggalWib(awalBulan);
  const mulaiOffset = kompAwal.dayIndexMonZero;

  return Array.from({ length: 42 }, (_, idx) => {
    const d = buatTanggalDariKomponenWib(year, monthZero, 1 - mulaiOffset + idx);
    const komp = ekstrakKomponenTanggalWib(d);
    return {
      dateKey: keKunciTanggalWib(d),
      date: d,
      year: komp.year,
      month: komp.month,
      dayOfMonth: komp.day,
      dayIndexMonZero: idx % 7,
    };
  });
}

export function formatRentangMingguWib(minggu: readonly WibCalendarDay[]): string {
  const awal = minggu[0];
  const akhir = minggu[6];
  if (!awal || !akhir) return '';
  return `${awal.dayOfMonth} ${NAMA_BULAN_SINGKAT_WIB[awal.month]} — ${akhir.dayOfMonth} ${NAMA_BULAN_SINGKAT_WIB[akhir.month]} ${akhir.year}`;
}
