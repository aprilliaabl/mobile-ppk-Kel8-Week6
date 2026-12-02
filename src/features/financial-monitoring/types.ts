import type {
  Laboratorium,
  RiwayatPembayaran,
  Sesi,
  StatusTagihanDenda,
  TagihanDenda,
} from '../../constants/types';

/** Rentang periode pemantauan keuangan denda terverifikasi dalam acuan WIB (FR-10). */
export type FinancialPeriodFilter = 'semua' | 'hari' | 'minggu' | 'bulan';

/** Filter status catatan denda pada panel Kelola -> Denda. */
export type FineStatusFilter = 'semua' | StatusTagihanDenda;

/** Satu transaksi pembayaran denda yang sudah terverifikasi (`LUNAS`) dan dinormalisasi. */
export interface VerifiedFineItem {
  id: string;
  orderIdMidtrans: string;
  tagihanId: string;
  praktikanId: string;
  namaPraktikan: string;
  sesiId: string;
  namaSesi: string;
  kelas: string;
  nominal: number;
  metodePembayaranKode: string;
  metodePembayaranLabel: string;
  midtransTransactionId: string | null;
  midtransStatus: string;
  waktuVerifikasiMs: number;
  tanggalVerifikasiWib: string;
  jamVerifikasiWib: string;
  tanggalTagihan: string;
}

/**
 * Satu catatan denda lengkap (semua status) beserta informasi praktikan, sesi/waktu pelaksanaan,
 * dan ruang laboratorium tempat denda terjadi untuk panel Kelola Aslab.
 */
export interface FineRecordDetailItem {
  id: string;
  praktikanId: string;
  namaPraktikan: string;
  nimPraktikan: string;
  sesiId: string;
  namaSesi: string;
  kelas: string;
  laboratoriumId: string | null;
  namaLaboratorium: string;
  detailLokasiLab: string;
  jadwalSesiWib: string;
  waktuTercatatWib: string;
  waktuAcuanMs: number;
  menitKeterlambatan: number;
  alasanDenda: string;
  alasanPembebasan: string | null;
  nominal: number;
  status: StatusTagihanDenda;
  apakahTerverifikasiLunas: boolean;
  metodePembayaranLabel: string | null;
  orderIdMidtrans: string | null;
  waktuBayarWib: string | null;
}

/** Jumlah catatan denda per status untuk badge pada filter status. */
export interface FineStatusCounts {
  semua: number;
  LUNAS: number;
  BELUM_DIBAYAR: number;
  PENDING: number;
  DIBEBASKAN: number;
  FAILED: number;
}

/** Ringkasan metrik keuangan yang dihitung murni HANYA dari pembayaran terverifikasi (`LUNAS`) sesuai aturan FR-10. */
export interface VerifiedFinancialSummary {
  /** Total nominal denda terverifikasi sesuai filter yang sedang aktif. */
  totalNominalTerfilter: number;
  /** Jumlah transaksi denda terverifikasi sesuai filter yang sedang aktif. */
  jumlahTransaksiTerfilter: number;
  /** Rata-rata nominal per transaksi terverifikasi pada filter aktif. */
  rataRataNominalTerfilter: number;
  /** Total seluruh penerimaan denda terverifikasi sepanjang waktu. */
  totalNominalKeseluruhan: number;
  /** Total jumlah transaksi terverifikasi sepanjang waktu. */
  jumlahTransaksiKeseluruhan: number;
  /** Penerimaan denda terverifikasi khusus hari ini (WIB). */
  nominalHariIniWib: number;
  /** Penerimaan denda terverifikasi khusus minggu ini (Senin–Minggu WIB). */
  nominalMingguIniWib: number;
  /** Penerimaan denda terverifikasi khusus bulan berjalan (WIB). */
  nominalBulanIniWib: number;
}

/** Pengelompokan riwayat keuangan per bulan/periode untuk laporan ringkas. */
export interface MonthlyFinancialGroup {
  kunciBulan: string;
  labelBulan: string;
  totalNominal: number;
  jumlahTransaksi: number;
}

export interface FinancialFilterParams {
  periode?: FinancialPeriodFilter;
  metode?: string;
  kataKunci?: string;
}

export interface FineRecordsFilterParams {
  status?: FineStatusFilter;
  laboratoriumId?: string;
  periode?: FinancialPeriodFilter;
  kataKunci?: string;
}

export type { Laboratorium, RiwayatPembayaran, Sesi, StatusTagihanDenda, TagihanDenda };
