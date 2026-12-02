const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const BULAN_SINGKAT = [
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

function keWaktuWib(date: Date): Date {
  return new Date(date.getTime() + WIB_OFFSET_MS);
}

function nomorHariWib(date: Date): number {
  const wib = keWaktuWib(date);
  return Math.floor(
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) / 86_400_000
  );
}

/** Format jam HH.mm dalam zona waktu WIB (UTC+7) secara konsisten di semua perangkat. */
export function formatJamWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--.--';
  const wib = keWaktuWib(d);
  const jam = String(wib.getUTCHours()).padStart(2, '0');
  const menit = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${jam}.${menit}`;
}

/** Format rentang jam pelaksanaan dalam WIB, mis. "08.00 – 10.00 WIB". */
export function formatRentangJamWib(mulaiIso: string, selesaiIso: string): string {
  return `${formatJamWib(mulaiIso)} – ${formatJamWib(selesaiIso)} WIB`;
}

/** Format tanggal ringkas mengacu pada kalender WIB (UTC+7). */
export function formatTanggalRingkasWib(iso: string, acuanSekarang: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const wib = keWaktuWib(d);
  const tanggalBulan = `${wib.getUTCDate()} ${BULAN_SINGKAT[wib.getUTCMonth()]}`;
  const selisih = nomorHariWib(d) - nomorHariWib(acuanSekarang);

  if (selisih === 0) return `Hari ini, ${tanggalBulan}`;
  if (selisih === 1) return `Besok, ${tanggalBulan}`;
  if (selisih === -1) return `Kemarin, ${tanggalBulan}`;
  return `${HARI_SINGKAT[wib.getUTCDay()]}, ${tanggalBulan}`;
}
