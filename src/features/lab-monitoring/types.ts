import type { Laboratorium, Sesi } from '../../constants/types';

/** Status operasional kegiatan sebuah laboratorium pada waktu acuan saat ini. */
export type LabActivityStatus = 'aktif' | 'terjadwal' | 'tersedia';

/** Data minimal keanggotaan praktikan untuk perhitungan overview tanpa menarik field berlebih. */
export interface PraktikanLabMembership {
  id: string;
  userId: string;
  laboratoriumId: string;
  nim: string;
  kelas: string;
}

/** Ringkasan status kegiatan dan jumlah praktikan pada satu laboratorium (FR-07). */
export interface LabActivityItem {
  laboratorium: Laboratorium;
  statusKegiatan: LabActivityStatus;
  jumlahPraktikan: number;
  sesiAktif: Sesi | null;
  sesiBerikutnya: Sesi | null;
  jumlahAntreanSesi: number;
}

/** Data metrik utama dan daftar status kegiatan laboratorium pada Dashboard Aslab (FR-07). */
export interface LabOverviewSummary {
  totalLaboratorium: number;
  totalPraktikanUnik: number;
  jumlahLabAktif: number;
  jumlahLabTerjadwal: number;
  jumlahLabTersedia: number;
  totalSesiSelesai: number;
  daftarStatusLab: LabActivityItem[];
}
