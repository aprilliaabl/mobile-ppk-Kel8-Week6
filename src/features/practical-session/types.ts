import type {
  Anggota,
  DataSesi,
  Laboratorium,
  PengajuanIzin,
  Sesi,
  StatusIzin,
  StatusSesi,
  TagihanDenda,
} from '../../constants/types';
import type { CatatanPresensi } from '../../constants/presensiStore';
import type { MonitoredScheduleItem } from '../schedule-monitoring/types';

/** Penugasan tanggung jawab seorang Asprak pada laboratorium dan kelas tertentu (FR-11). */
export interface AsprakLabAssignment {
  /** Kunci deterministik `${laboratoriumId}::${kelas || '*'}` */
  key: string;
  laboratoriumId: string;
  /** Nama kelas huruf kapital (mis. "IF-A"), atau string kosong "" bila mencakup seluruh kelas di lab tersebut. */
  kelas: string;
  /** Bernilai true bila Asprak ditugaskan ke laboratorium tanpa batas satu kelas spesifik. */
  semuaKelasDiLab: boolean;
}

/** Ringkasan satu kelas praktikum yang berada di bawah tanggung jawab Asprak (FR-11). */
export interface AsprakClassSummary {
  /** Kunci unik `${laboratoriumId}::${kelas}` */
  key: string;
  kelas: string;
  laboratoriumId: string;
  namaLab: string;
  kodeLab: string;
  gedungLab: string;
  radiusMeter: number;
  jumlahPraktikanTerdaftar: number;
  totalSesi: number;
  sesiDibukaCount: number;
  sesiMendatangCount: number;
  sesiSelesaiCount: number;
  sesiBerikutnya: Sesi | null;
}

/** Metadata status sinkronisasi snapshot Firestore untuk jadwal dan sesi Asprak. */
export interface AsprakScheduleSnapshotMeta {
  dariCache: boolean;
  tertundaIds: ReadonlySet<string>;
}

/** Ringkasan metrik tingkat atas untuk dashboard kelas dan jadwal Asprak (FR-11). */
export interface AsprakOverviewMetrics {
  totalKelas: number;
  totalLaboratorium: number;
  totalPraktikanTerdaftar: number;
  totalSesi: number;
  sesiDibuka: number;
  sesiMendatang: number;
  sesiSelesai: number;
}

/** Sel tanggal dalam kalender WIB untuk navigasi jadwal mingguan/bulanan Asprak. */
export interface WibCalendarDay {
  dateKey: string;
  date: Date;
  year: number;
  month: number;
  dayOfMonth: number;
  dayIndexMonZero: number;
}

export type StatusKehadiranAkhir =
  | 'TEPAT_WAKTU'
  | 'TERLAMBAT'
  | 'IZIN'
  | 'ALFA'
  | 'BELUM_HADIR';

export type TargetStatusPresensiAsprak =
  | 'TEPAT_WAKTU'
  | 'TERLAMBAT'
  | 'IZIN'
  | 'TIDAK_HADIR';

/** Satu baris gabungan roster kelas + catatan presensi + pengajuan izin + denda (FR-12). */
export interface SessionAttendanceRow {
  /** ID unik praktikan (`userId` / `praktikanId`). */
  praktikanId: string;
  nama: string;
  nim: string;
  kelas: string;
  status: StatusKehadiranAkhir;
  waktuKehadiran: string | null;
  menitTerlambat: number;
  dicatatOlehAsprak: boolean;
  presensi: CatatanPresensi | null;
  izin: PengajuanIzin | null;
  denda: TagihanDenda | null;
}

/** Ringkasan metrik kehadiran satu sesi praktikum (FR-12). */
export interface SessionAttendanceSummary {
  totalPeserta: number;
  hadirTotal: number;
  tepatWaktu: number;
  terlambat: number;
  izinDisetujui: number;
  izinPending: number;
  alfaAtauBelum: number;
  persenHadir: number;
}

/** Hasil validasi transisi status sesi praktikum (FR-12). */
export interface SessionTransitionValidation {
  valid: boolean;
  alasan?: string;
}

export type {
  Anggota,
  CatatanPresensi,
  DataSesi,
  Laboratorium,
  MonitoredScheduleItem,
  PengajuanIzin,
  Sesi,
  StatusIzin,
  StatusSesi,
  TagihanDenda,
};
