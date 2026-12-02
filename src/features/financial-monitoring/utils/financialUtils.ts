import type { RiwayatPembayaran } from '../../../constants/types';
import type {
  FinancialFilterParams,
  FinancialPeriodFilter,
  MonthlyFinancialGroup,
  VerifiedFinancialSummary,
  VerifiedFineItem,
} from '../types';

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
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

const LABEL_METODE_MIDTRANS: Record<string, string> = {
  qris: 'QRIS',
  gopay: 'GoPay',
  shopeepay: 'ShopeePay',
  bank_transfer: 'Transfer Bank (VA)',
  echannel: 'Mandiri Bill',
  permata_va: 'Permata VA',
  bca_va: 'BCA VA',
  bni_va: 'BNI VA',
  bri_va: 'BRI VA',
  cimb_va: 'CIMB VA',
  cstore: 'Gerai Retail',
  credit_card: 'Kartu Kredit/Debit',
  akulaku: 'Akulaku',
  kredivo: 'Kredivo',
};

function keKalenderWib(epochMs: number): Date {
  return new Date(epochMs + WIB_OFFSET_MS);
}

function dindingWibKeEpochMs(
  tahun: number,
  bulanIndex: number,
  tanggal: number,
  jam: number,
  menit: number,
  detik: number,
  milidetik: number
): number {
  return Date.UTC(tahun, bulanIndex, tanggal, jam, menit, detik, milidetik) - WIB_OFFSET_MS;
}

/** Format mata uang Rupiah penuh, mis. "Rp10.000". */
export function formatRupiah(nominal: number): string {
  const bersih = Number.isFinite(nominal) ? Math.max(0, Math.round(nominal)) : 0;
  return `Rp${bersih.toLocaleString('id-ID')}`;
}

/** Format mata uang Rupiah ringkas untuk kartu sempit, mis. "Rp1,5 jt" atau "Rp120.000". */
export function formatRupiahRingkas(nominal: number): string {
  const bersih = Number.isFinite(nominal) ? Math.max(0, Math.round(nominal)) : 0;
  if (bersih >= 1_000_000_000) {
    const nilai = (bersih / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `Rp${nilai} M`;
  }
  if (bersih >= 1_000_000) {
    const nilai = (bersih / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `Rp${nilai} jt`;
  }
  return `Rp${bersih.toLocaleString('id-ID')}`;
}

/** Memetakan kode `payment_type` Midtrans menjadi label metode pembayaran yang mudah dibaca. */
export function formatMetodePembayaran(metode?: string): string {
  const kode = String(metode ?? '').trim().toLowerCase();
  if (!kode) return 'Midtrans Terverifikasi';
  if (LABEL_METODE_MIDTRANS[kode]) return LABEL_METODE_MIDTRANS[kode];
  return kode
    .split(/[_-]+/)
    .filter(Boolean)
    .map((kata) => kata.charAt(0).toUpperCase() + kata.slice(1))
    .join(' ');
}

/**
 * Mengurai timestamp pembayaran terverifikasi ke milidetik UTC.
 * Mendukung format `settlement_time` Midtrans ("YYYY-MM-DD HH:mm:ss" dalam WIB)
 * maupun format standar ISO 8601 UTC ("YYYY-MM-DDTHH:mm:ss.sssZ").
 */
export function parseWaktuVerifikasiMs(kandidat: (string | undefined)[]): number {
  const polaMidtransWib =
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/;

  for (const mentah of kandidat) {
    const teks = String(mentah ?? '').trim();
    if (!teks) continue;

    // Jika tidak memiliki penanda zona waktu ('Z' atau offset +/-HH:MM), tafsirkan sebagai waktu dinding WIB dari Midtrans.
    const punyaZona = /Z$|[+-]\d{2}:?\d{2}$/i.test(teks);
    if (!punyaZona) {
      const cocok = polaMidtransWib.exec(teks);
      if (cocok) {
        const ms = cocok[7] ? Number(cocok[7].padEnd(3, '0')) : 0;
        return dindingWibKeEpochMs(
          Number(cocok[1]),
          Number(cocok[2]) - 1,
          Number(cocok[3]),
          Number(cocok[4]),
          Number(cocok[5]),
          Number(cocok[6]),
          ms
        );
      }
    }

    const parsed = Date.parse(teks);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  return 0;
}

export function formatTanggalWibDariMs(epochMs: number): string {
  if (!epochMs || epochMs <= 0) return '-';
  const wib = keKalenderWib(epochMs);
  return `${HARI_PENDEK[wib.getUTCDay()]}, ${wib.getUTCDate()} ${BULAN_PENDEK[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
}

export function formatJamWibDariMs(epochMs: number): string {
  if (!epochMs || epochMs <= 0) return '--.-- WIB';
  const wib = keKalenderWib(epochMs);
  const jam = String(wib.getUTCHours()).padStart(2, '0');
  const menit = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${jam}.${menit} WIB`;
}

/**
 * Penjaga bisnis utama FR-10:
 * HANYA menerima transaksi yang berstatus `LUNAS` dengan nominal valid (> 0)
 * dan bukan transaksi fraud challenge yang masih ditahan.
 */
export function apakahPembayaranTerverifikasi(item: RiwayatPembayaran): boolean {
  if (item.status !== 'LUNAS') return false;
  if (typeof item.nominal !== 'number' || !Number.isFinite(item.nominal) || item.nominal <= 0) {
    return false;
  }
  const txMidtrans = String(item.midtransStatus ?? '').trim().toLowerCase();
  if (txMidtrans === 'challenge' || txMidtrans === 'pending' || txMidtrans === 'deny' || txMidtrans === 'cancel' || txMidtrans === 'expire') {
    return false;
  }
  return true;
}

export function hitungBatasPeriodeKeuanganWib(
  periode: Exclude<FinancialPeriodFilter, 'semua'>,
  acuanSekarang: Date = new Date()
): { mulaiMs: number; selesaiMs: number; labelPeriode: string } {
  const wib = keKalenderWib(acuanSekarang.getTime());
  const tahun = wib.getUTCFullYear();
  const bulan = wib.getUTCMonth();
  const tanggal = wib.getUTCDate();
  const hari = wib.getUTCDay();

  if (periode === 'hari') {
    return {
      mulaiMs: dindingWibKeEpochMs(tahun, bulan, tanggal, 0, 0, 0, 0),
      selesaiMs: dindingWibKeEpochMs(tahun, bulan, tanggal, 23, 59, 59, 999),
      labelPeriode: `Hari Ini (${tanggal} ${BULAN_PENDEK[bulan]} ${tahun})`,
    };
  }

  if (periode === 'minggu') {
    const selisihSenin = hari === 0 ? -6 : 1 - hari;
    const mulaiMs = dindingWibKeEpochMs(tahun, bulan, tanggal + selisihSenin, 0, 0, 0, 0);
    const selesaiMs = dindingWibKeEpochMs(
      tahun,
      bulan,
      tanggal + selisihSenin + 6,
      23,
      59,
      59,
      999
    );
    const awal = keKalenderWib(mulaiMs);
    const akhir = keKalenderWib(selesaiMs);
    return {
      mulaiMs,
      selesaiMs,
      labelPeriode: `${awal.getUTCDate()} ${BULAN_PENDEK[awal.getUTCMonth()]} – ${akhir.getUTCDate()} ${BULAN_PENDEK[akhir.getUTCMonth()]} ${akhir.getUTCFullYear()}`,
    };
  }

  return {
    mulaiMs: dindingWibKeEpochMs(tahun, bulan, 1, 0, 0, 0, 0),
    selesaiMs: dindingWibKeEpochMs(tahun, bulan + 1, 0, 23, 59, 59, 999),
    labelPeriode: `${BULAN_PANJANG[bulan]} ${tahun}`,
  };
}

/**
 * Fungsi murni untuk memvalidasi, mendeduplikasi per `tagihanId`, memfilter per periode/metode/kata kunci,
 * serta menghitung ringkasan dan pengelompokan bulanan keuangan denda terverifikasi (FR-10).
 */
export function olahDataKeuanganTerverifikasi(
  daftarMentah: RiwayatPembayaran[],
  opsiFilter?: FinancialFilterParams,
  acuanSekarang: Date = new Date()
): {
  riwayatTerfilter: VerifiedFineItem[];
  ringkasan: VerifiedFinancialSummary;
  grupBulanan: MonthlyFinancialGroup[];
  opsiMetodeTersedia: string[];
  labelPeriodeAktif: string;
} {
  const periode = opsiFilter?.periode ?? 'semua';
  const filterMetode = (opsiFilter?.metode ?? 'semua').trim().toLowerCase();
  const kataKunci = (opsiFilter?.kataKunci ?? '').trim().toLowerCase();

  // 1. Saring ketat hanya pembayaran terverifikasi (`LUNAS`) & deduplikasi per `tagihanId` agar satu denda tidak pernah terhitung ganda.
  const perTagihan = new Map<string, VerifiedFineItem>();

  for (const dok of daftarMentah) {
    if (!apakahPembayaranTerverifikasi(dok)) continue;

    const waktuMs = parseWaktuVerifikasiMs([
      dok.dibayarPada,
      dok.waktuSelesaiIso,
      dok.updatedAtIso,
      dok.waktuTransaksiIso,
    ]);

    const kodeMetode = String(dok.metodePembayaran ?? '').trim().toLowerCase() || 'midtrans';
    const kunciTagihan = (dok.tagihanId || dok.orderIdMidtrans || dok.id).trim();
    if (!kunciTagihan) continue;

    const itemNormal: VerifiedFineItem = {
      id: dok.id || dok.orderIdMidtrans,
      orderIdMidtrans: dok.orderIdMidtrans || dok.id,
      tagihanId: dok.tagihanId || dok.id,
      praktikanId: dok.praktikanId,
      namaPraktikan: dok.namaPraktikan || 'Praktikan',
      sesiId: dok.sesiId,
      namaSesi: dok.namaSesi || 'Sesi Praktikum',
      kelas: dok.kelas || '-',
      nominal: Math.round(dok.nominal),
      metodePembayaranKode: kodeMetode,
      metodePembayaranLabel: formatMetodePembayaran(dok.metodePembayaran),
      midtransTransactionId: dok.midtransTransactionId ?? null,
      midtransStatus: String(dok.midtransStatus ?? 'settlement'),
      waktuVerifikasiMs: waktuMs,
      tanggalVerifikasiWib: formatTanggalWibDariMs(waktuMs),
      jamVerifikasiWib: formatJamWibDariMs(waktuMs),
      tanggalTagihan: dok.tanggalTagihan || '-',
    };

    const sudahAda = perTagihan.get(kunciTagihan);
    if (!sudahAda || itemNormal.waktuVerifikasiMs >= sudahAda.waktuVerifikasiMs) {
      perTagihan.set(kunciTagihan, itemNormal);
    }
  }

  const semuaTerverifikasi = Array.from(perTagihan.values()).sort((a, b) => {
    if (b.waktuVerifikasiMs !== a.waktuVerifikasiMs) {
      return b.waktuVerifikasiMs - a.waktuVerifikasiMs;
    }
    return b.orderIdMidtrans.localeCompare(a.orderIdMidtrans);
  });

  // 2. Hitung metrik global sepanjang waktu, hari ini, minggu ini, dan bulan ini dalam WIB.
  const batasHari = hitungBatasPeriodeKeuanganWib('hari', acuanSekarang);
  const batasMinggu = hitungBatasPeriodeKeuanganWib('minggu', acuanSekarang);
  const batasBulan = hitungBatasPeriodeKeuanganWib('bulan', acuanSekarang);

  let totalNominalKeseluruhan = 0;
  let nominalHariIniWib = 0;
  let nominalMingguIniWib = 0;
  let nominalBulanIniWib = 0;
  const himpunanMetode = new Set<string>();

  for (const item of semuaTerverifikasi) {
    totalNominalKeseluruhan += item.nominal;
    himpunanMetode.add(item.metodePembayaranKode);

    if (
      item.waktuVerifikasiMs >= batasHari.mulaiMs &&
      item.waktuVerifikasiMs <= batasHari.selesaiMs
    ) {
      nominalHariIniWib += item.nominal;
    }
    if (
      item.waktuVerifikasiMs >= batasMinggu.mulaiMs &&
      item.waktuVerifikasiMs <= batasMinggu.selesaiMs
    ) {
      nominalMingguIniWib += item.nominal;
    }
    if (
      item.waktuVerifikasiMs >= batasBulan.mulaiMs &&
      item.waktuVerifikasiMs <= batasBulan.selesaiMs
    ) {
      nominalBulanIniWib += item.nominal;
    }
  }

  // 3. Terapkan filter periode, metode pembayaran, dan kata kunci pencarian.
  const batasAktif =
    periode === 'semua'
      ? null
      : periode === 'hari'
      ? batasHari
      : periode === 'minggu'
      ? batasMinggu
      : batasBulan;

  const riwayatTerfilter = semuaTerverifikasi.filter((item) => {
    if (batasAktif) {
      if (
        item.waktuVerifikasiMs < batasAktif.mulaiMs ||
        item.waktuVerifikasiMs > batasAktif.selesaiMs
      ) {
        return false;
      }
    }

    if (filterMetode && filterMetode !== 'semua' && item.metodePembayaranKode !== filterMetode) {
      return false;
    }

    if (kataKunci) {
      const gabungan = [
        item.namaPraktikan,
        item.namaSesi,
        item.kelas,
        item.orderIdMidtrans,
        item.metodePembayaranLabel,
      ]
        .join(' ')
        .toLowerCase();
      if (!gabungan.includes(kataKunci)) return false;
    }

    return true;
  });

  // 4. Hitung ringkasan untuk daftar terfilter dan pengelompokan bulanan WIB.
  let totalNominalTerfilter = 0;
  const petaBulanan = new Map<string, MonthlyFinancialGroup>();

  for (const item of riwayatTerfilter) {
    totalNominalTerfilter += item.nominal;

    if (item.waktuVerifikasiMs > 0) {
      const wib = keKalenderWib(item.waktuVerifikasiMs);
      const tahun = wib.getUTCFullYear();
      const bulan = wib.getUTCMonth();
      const kunciBulan = `${tahun}-${String(bulan + 1).padStart(2, '0')}`;
      const labelBulan = `${BULAN_PANJANG[bulan]} ${tahun}`;

      const grup = petaBulanan.get(kunciBulan);
      if (grup) {
        grup.totalNominal += item.nominal;
        grup.jumlahTransaksi += 1;
      } else {
        petaBulanan.set(kunciBulan, {
          kunciBulan,
          labelBulan,
          totalNominal: item.nominal,
          jumlahTransaksi: 1,
        });
      }
    }
  }

  const jumlahTransaksiTerfilter = riwayatTerfilter.length;
  const rataRataNominalTerfilter =
    jumlahTransaksiTerfilter > 0
      ? Math.round(totalNominalTerfilter / jumlahTransaksiTerfilter)
      : 0;

  const grupBulanan = Array.from(petaBulanan.values()).sort((a, b) =>
    b.kunciBulan.localeCompare(a.kunciBulan)
  );

  return {
    riwayatTerfilter,
    ringkasan: {
      totalNominalTerfilter,
      jumlahTransaksiTerfilter,
      rataRataNominalTerfilter,
      totalNominalKeseluruhan,
      jumlahTransaksiKeseluruhan: semuaTerverifikasi.length,
      nominalHariIniWib,
      nominalMingguIniWib,
      nominalBulanIniWib,
    },
    grupBulanan,
    opsiMetodeTersedia: Array.from(himpunanMetode).sort(),
    labelPeriodeAktif: batasAktif ? batasAktif.labelPeriode : 'Seluruh Periode Terverifikasi',
  };
}
