import type { CatatanPresensi } from '../../../constants/presensiStore';
import type {
  Anggota,
  PengajuanIzin,
  Sesi,
  StatusSesi,
  TagihanDenda,
} from '../../../constants/types';
import type {
  SessionAttendanceRow,
  SessionAttendanceSummary,
  SessionTransitionValidation,
  StatusKehadiranAkhir,
} from '../types';

/**
 * Validasi aturan transisi status sesi praktikum (FR-12):
 * - Hanya `belum_dibuka -> dibuka` dan `dibuka -> ditutup` yang diizinkan.
 * - Tidak boleh menutup sesi yang belum dibuka atau membuka ulang sesi yang sudah ditutup.
 */
export function validasiTransisiStatusSesi(
  statusSaatIni: StatusSesi,
  statusTujuan: StatusSesi
): SessionTransitionValidation {
  if (statusSaatIni === statusTujuan) {
    if (statusTujuan === 'dibuka') {
      return { valid: false, alasan: 'Sesi praktikum ini sudah dalam status dibuka.' };
    }
    if (statusTujuan === 'ditutup') {
      return { valid: false, alasan: 'Sesi praktikum ini sudah ditutup sebelumnya.' };
    }
    return { valid: false, alasan: 'Status sesi tidak mengalami perubahan.' };
  }

  if (statusSaatIni === 'belum_dibuka' && statusTujuan === 'dibuka') {
    return { valid: true };
  }

  if (statusSaatIni === 'dibuka' && statusTujuan === 'ditutup') {
    return { valid: true };
  }

  if (statusSaatIni === 'belum_dibuka' && statusTujuan === 'ditutup') {
    return {
      valid: false,
      alasan: 'Sesi yang belum dibuka tidak dapat langsung ditutup.',
    };
  }

  if (statusSaatIni === 'ditutup') {
    return {
      valid: false,
      alasan: 'Sesi yang sudah ditutup tidak dapat dibuka atau diubah statusnya kembali.',
    };
  }

  return {
    valid: false,
    alasan: 'Transisi status sesi tidak valid.',
  };
}

function prioritasStatusKehadiran(status: StatusKehadiranAkhir): number {
  switch (status) {
    case 'TEPAT_WAKTU':
      return 0;
    case 'TERLAMBAT':
      return 1;
    case 'IZIN':
      return 2;
    case 'BELUM_HADIR':
      return 3;
    case 'ALFA':
      return 4;
  }
}

/**
 * Fungsi murni untuk menggabungkan roster praktikan kelas, catatan presensi, pengajuan izin,
 * dan tagihan denda menjadi satu daftar kehadiran utuh per praktikan (FR-12).
 */
export function gabungkanPresensiKelas(params: {
  sesi: Pick<Sesi, 'id' | 'kelas' | 'status'>;
  rosterKelas: readonly Anggota[];
  presensiList: readonly CatatanPresensi[];
  izinList: readonly PengajuanIzin[];
  dendaList: readonly TagihanDenda[];
}): SessionAttendanceRow[] {
  const { sesi, rosterKelas, presensiList, izinList, dendaList } = params;

  const presensiByUid = new Map<string, CatatanPresensi>();
  for (const p of presensiList) {
    if (p.sesiId !== sesi.id) continue;
    presensiByUid.set(p.praktikanId, p);
  }

  const izinByUid = new Map<string, PengajuanIzin>();
  for (const iz of izinList) {
    if (iz.sesiId !== sesi.id) continue;
    izinByUid.set(iz.praktikanId, iz);
  }

  const dendaByUid = new Map<string, TagihanDenda>();
  for (const d of dendaList) {
    if (d.sesiId !== sesi.id) continue;
    dendaByUid.set(d.praktikanId, d);
  }

  const identitasMap = new Map<
    string,
    { praktikanId: string; nama: string; nim: string; kelas: string }
  >();

  for (const anggota of rosterKelas) {
    if (anggota.role !== 'praktikan') continue;
    const uid = anggota.userId.trim();
    if (!uid) continue;
    identitasMap.set(uid, {
      praktikanId: uid,
      nama: anggota.nama || 'Praktikan',
      nim: anggota.nim || '-',
      kelas: anggota.kelas || sesi.kelas,
    });
  }

  for (const p of presensiByUid.values()) {
    if (!identitasMap.has(p.praktikanId)) {
      identitasMap.set(p.praktikanId, {
        praktikanId: p.praktikanId,
        nama: p.namaPraktikan || 'Praktikan',
        nim: p.nimPraktikan || '-',
        kelas: p.kelas || sesi.kelas,
      });
    }
  }

  for (const iz of izinByUid.values()) {
    if (!identitasMap.has(iz.praktikanId)) {
      identitasMap.set(iz.praktikanId, {
        praktikanId: iz.praktikanId,
        nama: iz.namaPraktikan || 'Praktikan',
        nim: iz.nimPraktikan || '-',
        kelas: iz.kelas || sesi.kelas,
      });
    }
  }

  const rows: SessionAttendanceRow[] = [];

  for (const iden of identitasMap.values()) {
    const presensi = presensiByUid.get(iden.praktikanId) ?? null;
    const izin = izinByUid.get(iden.praktikanId) ?? null;
    const denda = dendaByUid.get(iden.praktikanId) ?? null;

    let status: StatusKehadiranAkhir;
    if (presensi && presensi.status === 'HADIR') {
      status = presensi.terlambat ? 'TERLAMBAT' : 'TEPAT_WAKTU';
    } else if (izin?.status === 'disetujui') {
      status = 'IZIN';
    } else if (sesi.status === 'ditutup') {
      status = 'ALFA';
    } else {
      status = 'BELUM_HADIR';
    }

    const dicatatOlehAsprak = Boolean(
      presensi && (presensi as CatatanPresensi & { dicatatOlehAsprak?: boolean }).dicatatOlehAsprak
    );

    rows.push({
      praktikanId: iden.praktikanId,
      nama: iden.nama,
      nim: iden.nim,
      kelas: iden.kelas,
      status,
      waktuKehadiran: presensi?.waktuKehadiran ?? null,
      menitTerlambat: presensi?.terlambat ? presensi.menitTerlambat ?? 0 : 0,
      dicatatOlehAsprak,
      presensi,
      izin,
      denda,
    });
  }

  return rows.sort((a, b) => {
    const diffStatus = prioritasStatusKehadiran(a.status) - prioritasStatusKehadiran(b.status);
    if (diffStatus !== 0) return diffStatus;
    return a.nama.localeCompare(b.nama, 'id');
  });
}

/** Menghitung ringkasan angka kehadiran dari baris presensi kelas (fungsi murni). */
export function hitungRingkasanPresensiSesi(
  rows: readonly SessionAttendanceRow[],
  fallbackTotalPeserta = 0
): SessionAttendanceSummary {
  let tepatWaktu = 0;
  let terlambat = 0;
  let izinDisetujui = 0;
  let izinPending = 0;
  let alfaAtauBelum = 0;

  for (const row of rows) {
    if (row.status === 'TEPAT_WAKTU') tepatWaktu += 1;
    else if (row.status === 'TERLAMBAT') terlambat += 1;
    else if (row.status === 'IZIN') izinDisetujui += 1;
    else alfaAtauBelum += 1;

    if (row.izin?.status === 'pending') {
      izinPending += 1;
    }
  }

  const hadirTotal = tepatWaktu + terlambat;
  const totalPeserta = Math.max(rows.length, fallbackTotalPeserta);
  const persenHadir =
    totalPeserta > 0 ? Math.min(100, Math.round((hadirTotal / totalPeserta) * 100)) : 0;

  return {
    totalPeserta,
    hadirTotal,
    tepatWaktu,
    terlambat,
    izinDisetujui,
    izinPending,
    alfaAtauBelum,
    persenHadir,
  };
}

export type FilterKehadiranSesi = 'semua' | 'hadir' | 'terlambat' | 'izin' | 'belum_alfa';

/** Menyaring baris presensi berdasarkan status filter dan pencarian nama/NIM. */
export function filterBarisPresensi(
  rows: readonly SessionAttendanceRow[],
  filterStatus: FilterKehadiranSesi,
  kataKunci: string
): SessionAttendanceRow[] {
  const q = kataKunci.trim().toLowerCase();

  return rows.filter((row) => {
    if (filterStatus === 'hadir' && row.status !== 'TEPAT_WAKTU' && row.status !== 'TERLAMBAT') {
      return false;
    }
    if (filterStatus === 'terlambat' && row.status !== 'TERLAMBAT') {
      return false;
    }
    if (filterStatus === 'izin' && row.status !== 'IZIN') {
      return false;
    }
    if (filterStatus === 'belum_alfa' && row.status !== 'BELUM_HADIR' && row.status !== 'ALFA') {
      return false;
    }

    if (!q) return true;
    return row.nama.toLowerCase().includes(q) || row.nim.toLowerCase().includes(q);
  });
}

/** Mengurutkan daftar pengajuan izin: pending paling atas (FIFO), lalu riwayat terbaru. */
export function urutkanPengajuanIzin(daftarIzin: readonly PengajuanIzin[]): PengajuanIzin[] {
  return [...daftarIzin].sort((a, b) => {
    const aPending = a.status === 'pending' ? 0 : 1;
    const bPending = b.status === 'pending' ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    if (a.status === 'pending') {
      return (a.createdAtIso || '').localeCompare(b.createdAtIso || '');
    }
    return (b.diprosesPada || b.createdAtIso || '').localeCompare(
      a.diprosesPada || a.createdAtIso || ''
    );
  });
}
