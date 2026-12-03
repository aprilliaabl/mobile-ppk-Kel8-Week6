import type { Laboratorium, Sesi } from '../../constants/types';

/** Kategori waktu pelaksanaan jadwal praktikum relatif terhadap waktu acuan WIB sekarang. */
export type SchedulePhase = 'berlangsung' | 'akan_datang';

/** Informasi lokasi pelaksanaan praktikum hasil pencocokan sesi dengan master laboratorium. */
export interface ResolvedLabLocation {
  laboratoriumId: string | null;
  namaLokasi: string;
  kodeLab: string | null;
  gedung: string | null;
  lantaiLabel: string | null;
  ruangSesi: string;
  radiusMeter: number | null;
  ringkasanLokasi: string;
}

/** Item jadwal terpantau yang siap dirender oleh komponen presentational (FR-08). */
export interface MonitoredScheduleItem {
  sesi: Sesi;
  fase: SchedulePhase;
  lokasi: ResolvedLabLocation;
  tanggalLabelWib: string;
  jamRentangWib: string;
  keteranganWaktuWib: string;
}

/** Struktur grup untuk komponen SectionList pemantauan jadwal. */
export interface ScheduleSection {
  key: SchedulePhase;
  judul: string;
  subjudul: string;
  data: MonitoredScheduleItem[];
}

/** Filter pemantauan jadwal praktikum untuk Aslab. */
export interface ScheduleFilterOptions {
  laboratoriumId?: string;
  kataKunci?: string;
  fase?: 'semua' | SchedulePhase;
}

/** Hasil olahan jadwal praktikum yang sedang berlangsung dan akan datang (FR-08). */
export interface ScheduleMonitoringResult {
  sedangBerlangsung: MonitoredScheduleItem[];
  akanDatang: MonitoredScheduleItem[];
  sections: ScheduleSection[];
  totalBerlangsung: number;
  totalAkanDatang: number;
  labelJamAcuanWib: string;
}

export type { Laboratorium, Sesi };
