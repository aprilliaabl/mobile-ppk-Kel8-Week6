import type {
  Laboratorium,
  RiwayatPembayaran,
  Sesi,
  TagihanDenda,
} from '../../../constants/types';
import type {
  FinancialFilterParams,
  FinancialPeriodFilter,
  FineRecordDetailItem,
  FineRecordsFilterParams,
  FineStatusCounts,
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

function formatJamSajaWib(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '--.--';
  const wib = keKalenderWib(ms);
  const jam = String(wib.getUTCHours()).padStart(2, '0');
  const menit = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${jam}.${menit}`;
}

/**
 * Penjaga bisnis utama FR-10:
 * HANYA menerima transaksi yang berstatus `LUNAS` dengan nominal valid (> 0)
 * dan bukan transaksi fraud challenge yang masih ditahan.
 */
export function apakahPembayaranTerverifikasi(
  item: Pick<RiwayatPembayaran, 'status' | 'nominal' | 'midtransStatus'>
): boolean {
  if (item.status !== 'LUNAS') return false;
  if (typeof item.nominal !== 'number' || !Number.isFinite(item.nominal) || item.nominal <= 0) {
    return false;
  }
  const txMidtrans = String(item.midtransStatus ?? '').trim().toLowerCase();
  if (
    txMidtrans === 'challenge' ||
    txMidtrans === 'pending' ||
    txMidtrans === 'deny' ||
    txMidtrans === 'cancel' ||
    txMidtrans === 'expire'
  ) {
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

function cocokkanLabDariSesi(
  sesi: Sesi | undefined,
  petaLabId: Map<string, Laboratorium>,
  daftarLab: Laboratorium[]
): Laboratorium | undefined {
  if (!sesi) return undefined;
  if (sesi.laboratoriumId) {
    const byId = petaLabId.get(sesi.laboratoriumId);
    if (byId) return byId;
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

export interface OlahCatatanDendaInput {
  daftarDenda: TagihanDenda[];
  daftarPembayaranLunas: RiwayatPembayaran[];
  daftarSesi: Sesi[];
  daftarLab: Laboratorium[];
  opsiFilter?: FineRecordsFilterParams;
  acuanSekarang?: Date;
}

/**
 * Fungsi murni untuk menyusun:
 * 1. Ringkasan keuangan yang HANYA menghitung pembayaran berstatus terverifikasi (`LUNAS`) sesuai aturan FR-10.
 * 2. Daftar lengkap catatan denda lintas status beserta siapa yang terkena denda, pada sesi/waktu kapan,
 *    dan pada laboratorium mana (untuk tab Kelola -> Denda).
 */
export function olahCatatanDendaLengkap({
  daftarDenda,
  daftarPembayaranLunas,
  daftarSesi,
  daftarLab,
  opsiFilter,
  acuanSekarang = new Date(),
}: OlahCatatanDendaInput): {
  daftarCatatan: FineRecordDetailItem[];
  ringkasanKeuanganLunas: VerifiedFinancialSummary;
  grupBulananLunas: MonthlyFinancialGroup[];
  jumlahPerStatus: FineStatusCounts;
  labelPeriodeAktif: string;
} {
  const filterStatus = opsiFilter?.status ?? 'semua';
  const filterLabId = (opsiFilter?.laboratoriumId ?? 'semua').trim();
  const periode = opsiFilter?.periode ?? 'semua';
  const kataKunci = (opsiFilter?.kataKunci ?? '').trim().toLowerCase();

  // Ringkasan uang masuk dihitung MURNI dari pembayaran terverifikasi (`LUNAS`) sesuai FR-10.
  const hasilVerifikasi = olahDataKeuanganTerverifikasi(
    daftarPembayaranLunas,
    { periode, kataKunci },
    acuanSekarang
  );

  // Indeks transaksi lunas per tagihanId untuk melengkapi kanal & waktu bayar pada catatan denda.
  const petaLunasPerTagihan = new Map<string, VerifiedFineItem>();
  for (const lunas of hasilVerifikasi.riwayatTerfilter) {
    petaLunasPerTagihan.set(lunas.tagihanId, lunas);
  }
  // Juga indeks tanpa filter periode/kata kunci supaya kartu catatan tetap punya detail lunas utuh.
  const semuaVerifikasiUtuh = olahDataKeuanganTerverifikasi(
    daftarPembayaranLunas,
    undefined,
    acuanSekarang
  );
  for (const lunas of semuaVerifikasiUtuh.riwayatTerfilter) {
    if (!petaLunasPerTagihan.has(lunas.tagihanId)) {
      petaLunasPerTagihan.set(lunas.tagihanId, lunas);
    }
  }

  const petaSesi = new Map<string, Sesi>();
  for (const s of daftarSesi) {
    petaSesi.set(s.id, s);
  }

  const petaLabId = new Map<string, Laboratorium>();
  for (const l of daftarLab) {
    petaLabId.set(l.id, l);
  }

  const batasPeriode =
    periode === 'semua' ? null : hitungBatasPeriodeKeuanganWib(periode, acuanSekarang);

  const jumlahPerStatus: FineStatusCounts = {
    semua: 0,
    LUNAS: 0,
    BELUM_DIBAYAR: 0,
    PENDING: 0,
    DIBEBASKAN: 0,
    FAILED: 0,
  };

  const semuaCatatan: FineRecordDetailItem[] = [];

  for (const denda of daftarDenda) {
    const sesi = petaSesi.get(denda.sesiId);
    const lab = cocokkanLabDariSesi(sesi, petaLabId, daftarLab);
    const infoLunas = petaLunasPerTagihan.get(denda.id);

    const labIdCocok = lab?.id ?? sesi?.laboratoriumId ?? null;
    const namaLaboratorium =
      lab?.nama ??
      (sesi?.ruang?.trim() ? sesi.ruang.trim() : 'Laboratorium belum terpetakan');
    const detailLokasiLab = lab
      ? [lab.kode, lab.gedung, lab.lantai ? `Lantai ${lab.lantai}` : null]
          .filter(Boolean)
          .join(' • ')
      : sesi?.ruang?.trim()
      ? `Ruang tercatat: ${sesi.ruang.trim()}`
      : 'Data sesi belum memiliki pemetaan ruang';

    const waktuSesiMs = sesi ? Date.parse(sesi.waktuMulai) : NaN;
    const jadwalSesiWib =
      sesi && !Number.isNaN(waktuSesiMs)
        ? `${formatTanggalWibDariMs(waktuSesiMs)} • ${formatJamSajaWib(
            sesi.waktuMulai
          )} – ${formatJamSajaWib(sesi.waktuSelesai)} WIB`
        : denda.tanggalTagihan || '-';

    const waktuDibuatMs = parseWaktuVerifikasiMs([denda.createdAtIso]);
    const waktuBayarMs =
      infoLunas?.waktuVerifikasiMs ||
      parseWaktuVerifikasiMs([denda.dibayarPada, denda.updatedAtIso]);
    const waktuAcuanMs =
      denda.status === 'LUNAS' && waktuBayarMs > 0
        ? waktuBayarMs
        : waktuDibuatMs > 0
        ? waktuDibuatMs
        : !Number.isNaN(waktuSesiMs)
        ? waktuSesiMs
        : 0;

    // Terapkan filter lab, periode, dan kata kunci lebih dulu sebelum menghitung badge status
    // sehingga angka pada setiap chip status mencerminkan filter lab/periode/pencarian aktif.
    if (filterLabId && filterLabId !== 'semua' && labIdCocok !== filterLabId) {
      continue;
    }

    if (batasPeriode) {
      if (
        waktuAcuanMs < batasPeriode.mulaiMs ||
        waktuAcuanMs > batasPeriode.selesaiMs
      ) {
        continue;
      }
    }

    const metodeLabel =
      denda.status === 'LUNAS'
        ? infoLunas?.metodePembayaranLabel ??
          (denda.metodePembayaran ? formatMetodePembayaran(denda.metodePembayaran) : 'Midtrans Terverifikasi')
        : denda.metodePembayaran
        ? formatMetodePembayaran(denda.metodePembayaran)
        : null;

    const orderId = infoLunas?.orderIdMidtrans ?? denda.orderIdMidtrans ?? null;
    const nimTampil = denda.nimPraktikan?.trim() || '-';

    if (kataKunci) {
      const gabungan = [
        denda.namaPraktikan,
        nimTampil,
        denda.namaSesi,
        denda.kelas,
        namaLaboratorium,
        detailLokasiLab,
        orderId ?? '',
        metodeLabel ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!gabungan.includes(kataKunci)) continue;
    }

    jumlahPerStatus.semua += 1;
    jumlahPerStatus[denda.status] += 1;

    if (filterStatus !== 'semua' && denda.status !== filterStatus) {
      continue;
    }

    const waktuTercatatWib =
      waktuDibuatMs > 0
        ? `${formatTanggalWibDariMs(waktuDibuatMs)} • ${formatJamWibDariMs(waktuDibuatMs)}`
        : denda.tanggalTagihan || '-';

    const waktuBayarWib =
      denda.status === 'LUNAS' && waktuBayarMs > 0
        ? `${formatTanggalWibDariMs(waktuBayarMs)} • ${formatJamWibDariMs(waktuBayarMs)}`
        : null;

    semuaCatatan.push({
      id: denda.id,
      praktikanId: denda.praktikanId,
      namaPraktikan: denda.namaPraktikan || 'Praktikan',
      nimPraktikan: nimTampil,
      sesiId: denda.sesiId,
      namaSesi: denda.namaSesi || sesi?.nama || 'Sesi Praktikum',
      kelas: denda.kelas || sesi?.kelas || '-',
      laboratoriumId: labIdCocok,
      namaLaboratorium,
      detailLokasiLab,
      jadwalSesiWib,
      waktuTercatatWib,
      waktuAcuanMs,
      menitKeterlambatan: denda.menitKeterlambatan || 0,
      alasanDenda: denda.alasan || `Terlambat ${denda.menitKeterlambatan || 0} menit`,
      alasanPembebasan: denda.alasanPembebasan ?? null,
      nominal: Math.round(Number(denda.nominal || 0)),
      status: denda.status,
      apakahTerverifikasiLunas:
        denda.status === 'LUNAS' &&
        apakahPembayaranTerverifikasi({
          status: denda.status,
          nominal: denda.nominal,
          midtransStatus: denda.midtransStatus,
        }),
      metodePembayaranLabel: metodeLabel,
      orderIdMidtrans: orderId,
      waktuBayarWib,
    });
  }

  semuaCatatan.sort((a, b) => {
    if (b.waktuAcuanMs !== a.waktuAcuanMs) {
      return b.waktuAcuanMs - a.waktuAcuanMs;
    }
    return a.namaPraktikan.localeCompare(b.namaPraktikan, 'id');
  });

  // Bila filter laboratorium dipilih, sesuaikan total terfilter lunas pada lab tersebut (tetap MURNI hanya yang LUNAS!).
  const ringkasanFinal: VerifiedFinancialSummary =
    filterLabId && filterLabId !== 'semua'
      ? (() => {
          const lunasDiLab = semuaCatatan.filter((c) => c.apakahTerverifikasiLunas);
          const totalLab = lunasDiLab.reduce((acc, c) => acc + c.nominal, 0);
          const jmlLab = lunasDiLab.length;
          return {
            ...hasilVerifikasi.ringkasan,
            totalNominalTerfilter: totalLab,
            jumlahTransaksiTerfilter: jmlLab,
            rataRataNominalTerfilter: jmlLab > 0 ? Math.round(totalLab / jmlLab) : 0,
          };
        })()
      : hasilVerifikasi.ringkasan;

  return {
    daftarCatatan: semuaCatatan,
    ringkasanKeuanganLunas: ringkasanFinal,
    grupBulananLunas: hasilVerifikasi.grupBulanan,
    jumlahPerStatus,
    labelPeriodeAktif: hasilVerifikasi.labelPeriodeAktif,
  };
}
