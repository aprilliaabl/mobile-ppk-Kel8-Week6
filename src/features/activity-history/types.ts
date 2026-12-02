import type { Laboratorium, Sesi } from '../../constants/types';

/** Filter rentang waktu kegiatan laboratorium pada dashboard (FR-09). */
export type ActivityPeriodFilter = 'hari' | 'minggu' | 'bulan';

/** Cakupan waktu pada tab riwayat: bisa difilter per periode atau menampilkan riwayat terbaru lintas bulan. */
export type ActivityScopeFilter = ActivityPeriodFilter | 'semua_riwayat';

/** Mode tampilan: kegiatan terfilter pada periode vs log riwayat kegiatan selesai. */
export type ActivityViewMode = 'kegiatan' | 'riwayat';

/** Status siklus kegiatan laboratorium terhadap waktu acuan WIB sekarang. */
export type ActivityLifecycleStatus = 'berlangsung' | 'terjadwal' | 'selesai';

/** Batas awal dan akhir periode dalam ISO UTC yang dihitung dari kalender WIB (UTC+7). */
export interface DateRangeWindowWib {
  periode: ActivityPeriodFilter;
  mulaiIso: string;
  selesaiIso: string;
  labelPeriode: string;
}

/** Satu rekaman kegiatan atau riwayat kegiatan laboratorium yang siap dirender di FlatList (FR-09). */
export interface LabActivityRecord {
  sesi: Sesi;
  siklus: ActivityLifecycleStatus;
  laboratoriumIdCocok: string | null;
  namaLokasi: string;
  detailLokasi: string;
  tanggalWib: string;
  jamRentangWib: string;
  infoPenyelesaianWib: string | null;
}

/** Ringkasan metrik kegiatan pada periode/filter aktif (FR-09). */
export interface ActivityFilterSummary {
  totalKegiatan: number;
  jumlahSelesai: number;
  jumlahBerlangsung: number;
  jumlahTerjadwal: number;
  totalPesertaTerlibat: number;
}

export interface ActivityHistoryFilterParams {
  mode: ActivityViewMode;
  cakupan: ActivityScopeFilter;
  laboratoriumId?: string;
  kataKunci?: string;
}

export type { Laboratorium, Sesi };
