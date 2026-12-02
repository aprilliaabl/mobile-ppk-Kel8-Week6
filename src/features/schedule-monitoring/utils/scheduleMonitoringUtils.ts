import type { Laboratorium, Sesi } from '../../../constants/types';
import type {
  MonitoredScheduleItem,
  ResolvedLabLocation,
  ScheduleFilterOptions,
  ScheduleMonitoringResult,
  SchedulePhase,
  ScheduleSection,
} from '../types';

/** Offset tetap zona waktu Waktu Indonesia Barat (Asia/Jakarta, UTC+7). */
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const HARI_PANJANG = [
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

function keTanggalWib(date: Date): Date {
  return new Date(date.getTime() + WIB_OFFSET_MS);
}

function indeksHariWib(date: Date): number {
  const wib = keTanggalWib(date);
  return Math.floor(
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) / 86_400_000
  );
}

/** Memformat jam HH.mm dalam acuan zona waktu WIB (UTC+7). */
export function formatJamWibKonsisten(dateAtauIso: Date | string): string {
  const d = typeof dateAtauIso === 'string' ? new Date(dateAtauIso) : dateAtauIso;
  if (Number.isNaN(d.getTime())) return '--.--';
  const wib = keTanggalWib(d);
  const jam = String(wib.getUTCHours()).padStart(2, '0');
  const menit = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${jam}.${menit}`;
}

/** Memformat rentang pelaksanaan HH.mm – HH.mm WIB. */
export function formatRentangPelaksanaanWib(mulaiIso: string, selesaiIso: string): string {
  return `${formatJamWibKonsisten(mulaiIso)} – ${formatJamWibKonsisten(selesaiIso)} WIB`;
}

/** Memformat tanggal pelaksanaan berdasarkan kalender WIB relatif terhadap `acuanSekarang`. */
export function formatTanggalPelaksanaanWib(iso: string, acuanSekarang: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Tanggal tidak valid';
  const wib = keTanggalWib(d);
  const tglBulanTahun = `${wib.getUTCDate()} ${BULAN_PENDEK[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
  const selisihHari = indeksHariWib(d) - indeksHariWib(acuanSekarang);

  if (selisihHari === 0) return `Hari ini, ${tglBulanTahun}`;
  if (selisihHari === 1) return `Besok, ${tglBulanTahun}`;
  return `${HARI_PANJANG[wib.getUTCDay()]}, ${tglBulanTahun}`;
}

/** Menyusun informasi lokasi lengkap dari dokumen sesi dan master laboratorium. */
export function petakanLokasiSesi(
  sesi: Sesi,
  daftarLab: Laboratorium[]
): ResolvedLabLocation {
  let labCocok: Laboratorium | undefined;

  if (sesi.laboratoriumId) {
    labCocok = daftarLab.find((lab) => lab.id === sesi.laboratoriumId);
  }
  if (!labCocok && sesi.ruang.trim()) {
    const ruangNorm = sesi.ruang.trim().toLowerCase();
    labCocok = daftarLab.find(
      (lab) =>
        lab.id.trim().toLowerCase() === ruangNorm ||
        lab.kode.trim().toLowerCase() === ruangNorm ||
        lab.nama.trim().toLowerCase() === ruangNorm
    );
  }

  if (labCocok) {
    const lantaiLabel =
      labCocok.lantai !== undefined && String(labCocok.lantai).trim() !== ''
        ? `Lantai ${labCocok.lantai}`
        : null;
    const gedung = labCocok.gedung.trim() || null;
    const bagianLokasi = [gedung, lantaiLabel].filter(Boolean);

    return {
      laboratoriumId: labCocok.id,
      namaLokasi: labCocok.nama,
      kodeLab: labCocok.kode || labCocok.id,
      gedung,
      lantaiLabel,
      ruangSesi: sesi.ruang,
      radiusMeter: labCocok.radius,
      ringkasanLokasi:
        bagianLokasi.length > 0
          ? `${labCocok.nama} • ${bagianLokasi.join(' • ')}`
          : labCocok.nama,
    };
  }

  const namaFallback = sesi.ruang.trim() || 'Ruang belum ditentukan';
  return {
    laboratoriumId: sesi.laboratoriumId ?? null,
    namaLokasi: namaFallback,
    kodeLab: sesi.laboratoriumId ?? null,
    gedung: null,
    lantaiLabel: null,
    ruangSesi: sesi.ruang,
    radiusMeter: typeof sesi.radius === 'number' ? sesi.radius : null,
    ringkasanLokasi: namaFallback,
  };
}

/**
 * Menentukan fase jadwal (`berlangsung` vs `akan_datang`) terhadap waktu `acuanSekarang`.
 * Mengembalikan `null` bila sesi sudah ditutup atau slot waktu jadwal telah lewat tanpa pernah dibuka.
 */
export function tentukanFaseJadwal(sesi: Sesi, acuanSekarang: Date): SchedulePhase | null {
  if (sesi.status === 'ditutup') return null;

  const nowMs = acuanSekarang.getTime();
  const mulaiMs = Date.parse(sesi.waktuMulai);
  const selesaiMs = Date.parse(sesi.waktuSelesai);

  if (sesi.status === 'dibuka') {
    return 'berlangsung';
  }

  if (!Number.isNaN(mulaiMs) && !Number.isNaN(selesaiMs) && mulaiMs <= nowMs && nowMs <= selesaiMs) {
    return 'berlangsung';
  }

  if (!Number.isNaN(mulaiMs) && mulaiMs > nowMs) {
    return 'akan_datang';
  }

  return null;
}

function buatKeteranganRelatifWib(
  sesi: Sesi,
  fase: SchedulePhase,
  acuanSekarang: Date
): string {
  const nowMs = acuanSekarang.getTime();
  const mulaiMs = Date.parse(sesi.waktuMulai);
  const selesaiMs = Date.parse(sesi.waktuSelesai);

  if (fase === 'berlangsung') {
    if (!Number.isNaN(selesaiMs) && selesaiMs > nowMs) {
      const sisaMenit = Math.max(1, Math.ceil((selesaiMs - nowMs) / 60_000));
      if (sisaMenit < 60) {
        return `Sedang berjalan • berakhir ${sisaMenit} menit lagi`;
      }
      return `Sedang berjalan • berakhir pukul ${formatJamWibKonsisten(sesi.waktuSelesai)} WIB`;
    }
    return sesi.status === 'dibuka'
      ? 'Sesi presensi masih dibuka oleh Asprak'
      : 'Sedang dalam jam pelaksanaan praktikum';
  }

  if (!Number.isNaN(mulaiMs)) {
    const selisihMenit = Math.max(1, Math.ceil((mulaiMs - nowMs) / 60_000));
    if (selisihMenit < 60) {
      return `Dimulai dalam ${selisihMenit} menit`;
    }
    if (selisihMenit < 24 * 60) {
      const jam = Math.floor(selisihMenit / 60);
      const menit = selisihMenit % 60;
      return menit > 0
        ? `Dimulai dalam ${jam} jam ${menit} menit`
        : `Dimulai dalam ${jam} jam`;
    }
  }
  return `Terjadwal pada pukul ${formatJamWibKonsisten(sesi.waktuMulai)} WIB`;
}

/**
 * Fungsi murni untuk menyusun daftar jadwal sedang berlangsung dan akan datang
 * lengkap dengan detail lokasi laboratorium dan waktu pelaksanaan WIB (FR-08).
 */
export function susunJadwalTerpantau(
  daftarSesi: Sesi[],
  daftarLab: Laboratorium[],
  acuanSekarang: Date = new Date(),
  opsiFilter?: ScheduleFilterOptions
): ScheduleMonitoringResult {
  const filterLabId = opsiFilter?.laboratoriumId?.trim() ?? '';
  const kataKunci = opsiFilter?.kataKunci?.trim().toLowerCase() ?? '';
  const filterFase = opsiFilter?.fase ?? 'semua';

  const sedangBerlangsungAll: MonitoredScheduleItem[] = [];
  const akanDatangAll: MonitoredScheduleItem[] = [];

  for (const sesi of daftarSesi) {
    const fase = tentukanFaseJadwal(sesi, acuanSekarang);
    if (!fase) continue;

    const lokasi = petakanLokasiSesi(sesi, daftarLab);

    if (filterLabId && filterLabId !== 'semua' && lokasi.laboratoriumId !== filterLabId) {
      continue;
    }

    if (kataKunci) {
      const gabunganTeks = [
        sesi.nama,
        sesi.kelas,
        lokasi.namaLokasi,
        lokasi.kodeLab ?? '',
        lokasi.gedung ?? '',
        sesi.ruang,
      ]
        .join(' ')
        .toLowerCase();

      if (!gabunganTeks.includes(kataKunci)) continue;
    }

    const item: MonitoredScheduleItem = {
      sesi,
      fase,
      lokasi,
      tanggalLabelWib: formatTanggalPelaksanaanWib(sesi.waktuMulai, acuanSekarang),
      jamRentangWib: formatRentangPelaksanaanWib(sesi.waktuMulai, sesi.waktuSelesai),
      keteranganWaktuWib: buatKeteranganRelatifWib(sesi, fase, acuanSekarang),
    };

    if (fase === 'berlangsung') {
      sedangBerlangsungAll.push(item);
    } else {
      akanDatangAll.push(item);
    }
  }

  sedangBerlangsungAll.sort((a, b) => {
    if (a.sesi.status !== b.sesi.status) {
      return a.sesi.status === 'dibuka' ? -1 : 1;
    }
    const cmpWaktu = a.sesi.waktuMulai.localeCompare(b.sesi.waktuMulai);
    if (cmpWaktu !== 0) return cmpWaktu;
    return a.lokasi.namaLokasi.localeCompare(b.lokasi.namaLokasi, 'id');
  });

  akanDatangAll.sort((a, b) => {
    const cmpWaktu = a.sesi.waktuMulai.localeCompare(b.sesi.waktuMulai);
    if (cmpWaktu !== 0) return cmpWaktu;
    return a.lokasi.namaLokasi.localeCompare(b.lokasi.namaLokasi, 'id');
  });

  const sedangBerlangsung =
    filterFase === 'akan_datang' ? [] : sedangBerlangsungAll;
  const akanDatang =
    filterFase === 'berlangsung' ? [] : akanDatangAll;

  const sections: ScheduleSection[] = [];
  if (sedangBerlangsung.length > 0) {
    sections.push({
      key: 'berlangsung',
      judul: 'Sedang Berlangsung',
      subjudul: `${sedangBerlangsung.length} sesi aktif di laboratorium saat ini`,
      data: sedangBerlangsung,
    });
  }
  if (akanDatang.length > 0) {
    sections.push({
      key: 'akan_datang',
      judul: 'Akan Datang',
      subjudul: `${akanDatang.length} jadwal praktikum berikutnya`,
      data: akanDatang,
    });
  }

  return {
    sedangBerlangsung,
    akanDatang,
    sections,
    totalBerlangsung: sedangBerlangsungAll.length,
    totalAkanDatang: akanDatangAll.length,
    labelJamAcuanWib: `${formatJamWibKonsisten(acuanSekarang)} WIB`,
  };
}
