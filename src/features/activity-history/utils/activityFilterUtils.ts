import type { Laboratorium, Sesi } from '../../../constants/types';
import type {
  ActivityFilterSummary,
  ActivityLifecycleStatus,
  ActivityPeriodFilter,
  ActivityViewMode,
  DateRangeWindowWib,
  LabActivityRecord,
} from '../types';

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const NAMA_HARI = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const BULAN_PENDEK = [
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

const BULAN_PANJANG = [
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

function keKalenderWib(date: Date): Date {
  return new Date(date.getTime() + WIB_OFFSET_MS);
}

/** Mengonversi komponen tanggal & jam dinding WIB (UTC+7) ke string ISO 8601 UTC (`...Z`). */
function waktuDindingWibKeUtcIso(
  tahun: number,
  bulanIndex: number,
  tanggal: number,
  jam: number,
  menit: number,
  detik: number,
  milidetik: number
): string {
  const epochUtc =
    Date.UTC(tahun, bulanIndex, tanggal, jam, menit, detik, milidetik) - WIB_OFFSET_MS;
  return new Date(epochUtc).toISOString();
}

export function formatJamWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--.--';
  const wib = keKalenderWib(d);
  const jam = String(wib.getUTCHours()).padStart(2, '0');
  const menit = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${jam}.${menit}`;
}

export function formatRentangWib(mulaiIso: string, selesaiIso: string): string {
  return `${formatJamWib(mulaiIso)} – ${formatJamWib(selesaiIso)} WIB`;
}

export function formatTanggalLengkapWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const wib = keKalenderWib(d);
  return `${NAMA_HARI[wib.getUTCDay()]}, ${wib.getUTCDate()} ${BULAN_PENDEK[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
}

/**
 * Menghitung batas awal (`00:00:00.000 WIB`) dan akhir (`23:59:59.999 WIB`)
 * untuk filter Hari Ini, Minggu Ini (Senin–Minggu), dan Bulan Ini dalam ISO UTC.
 */
export function hitungRentangPeriodeWib(
  periode: ActivityPeriodFilter,
  acuanSekarang: Date = new Date()
): DateRangeWindowWib {
  const wib = keKalenderWib(acuanSekarang);
  const tahun = wib.getUTCFullYear();
  const bulan = wib.getUTCMonth();
  const tanggal = wib.getUTCDate();
  const hariMinggu = wib.getUTCDay();

  if (periode === 'hari') {
    const mulaiIso = waktuDindingWibKeUtcIso(tahun, bulan, tanggal, 0, 0, 0, 0);
    const selesaiIso = waktuDindingWibKeUtcIso(tahun, bulan, tanggal, 23, 59, 59, 999);
    const labelPeriode = `${NAMA_HARI[hariMinggu]}, ${tanggal} ${BULAN_PANJANG[bulan]} ${tahun}`;
    return { periode, mulaiIso, selesaiIso, labelPeriode };
  }

  if (periode === 'minggu') {
    // Minggu akademik dimulai hari Senin (1) hingga Minggu (0 -> +6 dari Senin).
    const selisihKeSenin = hariMinggu === 0 ? -6 : 1 - hariMinggu;
    const tanggalSenin = tanggal + selisihKeSenin;
    const tanggalMinggu = tanggalSenin + 6;

    const mulaiIso = waktuDindingWibKeUtcIso(tahun, bulan, tanggalSenin, 0, 0, 0, 0);
    const selesaiIso = waktuDindingWibKeUtcIso(tahun, bulan, tanggalMinggu, 23, 59, 59, 999);

    const awalWib = keKalenderWib(new Date(mulaiIso));
    const akhirWib = keKalenderWib(new Date(selesaiIso));
    const labelAwal = `${awalWib.getUTCDate()} ${BULAN_PENDEK[awalWib.getUTCMonth()]}`;
    const labelAkhir = `${akhirWib.getUTCDate()} ${BULAN_PENDEK[akhirWib.getUTCMonth()]} ${akhirWib.getUTCFullYear()}`;

    return {
      periode,
      mulaiIso,
      selesaiIso,
      labelPeriode: `${labelAwal} – ${labelAkhir}`,
    };
  }

  // Periode 'bulan': tanggal 1 pukul 00:00 WIB s/d hari terakhir bulan pukul 23:59:59.999 WIB
  const mulaiIso = waktuDindingWibKeUtcIso(tahun, bulan, 1, 0, 0, 0, 0);
  const selesaiIso = waktuDindingWibKeUtcIso(tahun, bulan + 1, 0, 23, 59, 59, 999);
  const labelPeriode = `${BULAN_PANJANG[bulan]} ${tahun}`;

  return { periode, mulaiIso, selesaiIso, labelPeriode };
}

/** Menentukan status siklus kegiatan (`berlangsung`, `terjadwal`, atau `selesai`) secara deterministik. */
export function tentukanSiklusKegiatan(
  sesi: Sesi,
  acuanSekarang: Date
): ActivityLifecycleStatus {
  if (sesi.status === 'ditutup') return 'selesai';
  if (sesi.status === 'dibuka') return 'berlangsung';

  const nowMs = acuanSekarang.getTime();
  const mulaiMs = Date.parse(sesi.waktuMulai);
  const selesaiMs = Date.parse(sesi.waktuSelesai);

  if (!Number.isNaN(mulaiMs) && !Number.isNaN(selesaiMs)) {
    if (mulaiMs <= nowMs && nowMs <= selesaiMs) return 'berlangsung';
    if (selesaiMs < nowMs) return 'selesai';
  }

  return 'terjadwal';
}

function cocokkanLab(sesi: Sesi, daftarLab: Laboratorium[]): Laboratorium | undefined {
  if (sesi.laboratoriumId) {
    const exact = daftarLab.find((l) => l.id === sesi.laboratoriumId);
    if (exact) return exact;
  }
  const ruangNorm = sesi.ruang.trim().toLowerCase();
  if (!ruangNorm) return undefined;
  return daftarLab.find(
    (l) =>
      l.id.trim().toLowerCase() === ruangNorm ||
      l.kode.trim().toLowerCase() === ruangNorm ||
      l.nama.trim().toLowerCase() === ruangNorm
  );
}

export interface OlahKegiatanInput {
  daftarSesi: Sesi[];
  daftarLab: Laboratorium[];
  mode: ActivityViewMode;
  laboratoriumId?: string;
  kataKunci?: string;
  acuanSekarang?: Date;
}

/**
 * Fungsi murni untuk memfilter, mengelompokkan metrik, dan mengurutkan kegiatan laboratorium
 * maupun riwayat kegiatan laboratorium (FR-09).
 */
export function olahDaftarKegiatanLaboratorium({
  daftarSesi,
  daftarLab,
  mode,
  laboratoriumId = 'semua',
  kataKunci = '',
  acuanSekarang = new Date(),
}: OlahKegiatanInput): {
  daftar: LabActivityRecord[];
  ringkasan: ActivityFilterSummary;
} {
  const filterLab = laboratoriumId.trim();
  const kueri = kataKunci.trim().toLowerCase();

  const hasil: LabActivityRecord[] = [];
  let jumlahSelesai = 0;
  let jumlahBerlangsung = 0;
  let jumlahTerjadwal = 0;
  let totalPesertaTerlibat = 0;

  for (const sesi of daftarSesi) {
    const siklus = tentukanSiklusKegiatan(sesi, acuanSekarang);

    if (mode === 'riwayat' && siklus !== 'selesai') {
      continue;
    }

    const lab = cocokkanLab(sesi, daftarLab);
    const idLabCocok = lab?.id ?? sesi.laboratoriumId ?? null;

    if (filterLab && filterLab !== 'semua' && idLabCocok !== filterLab) {
      continue;
    }

    const namaLokasi = lab?.nama ?? (sesi.ruang.trim() || 'Ruang belum ditentukan');
    const detailLokasi = lab
      ? [lab.gedung, lab.lantai ? `Lantai ${lab.lantai}` : null]
          .filter(Boolean)
          .join(' • ')
      : `Ruang sesi: ${sesi.ruang || '-'}`;

    if (kueri) {
      const gabungan = [
        sesi.nama,
        sesi.kelas,
        namaLokasi,
        lab?.kode ?? '',
        lab?.gedung ?? '',
        sesi.ruang,
      ]
        .join(' ')
        .toLowerCase();
      if (!gabungan.includes(kueri)) continue;
    }

    if (siklus === 'selesai') jumlahSelesai += 1;
    else if (siklus === 'berlangsung') jumlahBerlangsung += 1;
    else jumlahTerjadwal += 1;

    totalPesertaTerlibat += sesi.jumlahPeserta || 0;

    let infoPenyelesaianWib: string | null = null;
    if (siklus === 'selesai') {
      infoPenyelesaianWib = sesi.ditutupPada
        ? `Sesi ditutup pukul ${formatJamWib(sesi.ditutupPada)} WIB`
        : `Selesai sesuai jadwal pukul ${formatJamWib(sesi.waktuSelesai)} WIB`;
    }

    hasil.push({
      sesi,
      siklus,
      laboratoriumIdCocok: idLabCocok,
      namaLokasi,
      detailLokasi,
      tanggalWib: formatTanggalLengkapWib(sesi.waktuMulai),
      jamRentangWib: formatRentangWib(sesi.waktuMulai, sesi.waktuSelesai),
      infoPenyelesaianWib,
    });
  }

  const bobotSiklus: Record<ActivityLifecycleStatus, number> = {
    berlangsung: 0,
    terjadwal: 1,
    selesai: 2,
  };

  hasil.sort((a, b) => {
    if (mode === 'riwayat') {
      return b.sesi.waktuMulai.localeCompare(a.sesi.waktuMulai);
    }
    const selisihSiklus = bobotSiklus[a.siklus] - bobotSiklus[b.siklus];
    if (selisihSiklus !== 0) return selisihSiklus;
    if (a.siklus === 'selesai') {
      return b.sesi.waktuMulai.localeCompare(a.sesi.waktuMulai);
    }
    return a.sesi.waktuMulai.localeCompare(b.sesi.waktuMulai);
  });

  return {
    daftar: hasil,
    ringkasan: {
      totalKegiatan: hasil.length,
      jumlahSelesai,
      jumlahBerlangsung,
      jumlahTerjadwal,
      totalPesertaTerlibat,
    },
  };
}
