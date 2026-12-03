import type { RiwayatPembayaran } from '../../constants/types';

/** Rentang periode pemantauan keuangan denda terverifikasi dalam acuan WIB (FR-10). */
export type FinancialPeriodFilter = 'semua' | 'hari' | 'minggu' | 'bulan';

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

/** Ringkasan metrik keuangan yang dihitung murni dari pembayaran terverifikasi (FR-10). */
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

export type { RiwayatPembayaran };
