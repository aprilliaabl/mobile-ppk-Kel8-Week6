import type { Laboratorium, Sesi } from '../../../constants/types';
import type {
  LabActivityItem,
  LabActivityStatus,
  LabOverviewSummary,
  PraktikanLabMembership,
} from '../types';

const URUTAN_PRIORITAS_STATUS: Record<LabActivityStatus, number> = {
  aktif: 0,
  terjadwal: 1,
  tersedia: 2,
};

/**
 * Mencocokkan sesi praktikum ke laboratorium berdasarkan `laboratoriumId`
 * atau fallback pencocokan nama/kode `ruang` untuk dokumen sesi lama.
 */
export function cocokkanLabUntukSesi(
  sesi: Pick<Sesi, 'laboratoriumId' | 'ruang'>,
  daftarLab: Laboratorium[]
): Laboratorium | undefined {
  if (sesi.laboratoriumId) {
    const berdasarkanId = daftarLab.find((lab) => lab.id === sesi.laboratoriumId);
    if (berdasarkanId) return berdasarkanId;
  }

  const ruangNorm = sesi.ruang.trim().toLowerCase();
  if (!ruangNorm) return undefined;

  return daftarLab.find(
    (lab) =>
      lab.id.trim().toLowerCase() === ruangNorm ||
      lab.kode.trim().toLowerCase() === ruangNorm ||
      lab.nama.trim().toLowerCase() === ruangNorm
  );
}

export interface HitungOverviewLabInput {
  daftarLab: Laboratorium[];
  keanggotaanPraktikan: PraktikanLabMembership[];
  sesiAktifDanMendatang: Sesi[];
  totalLabServer?: number | null;
  totalSesiSelesai?: number;
  waktuSekarang?: Date;
}

/**
 * Fungsi murni untuk menghitung jumlah laboratorium, jumlah praktikan unik (deduplikasi `userId`),
 * serta status kegiatan operasional setiap laboratorium (FR-07).
 */
export function hitungRingkasanOverviewLab({
  daftarLab,
  keanggotaanPraktikan,
  sesiAktifDanMendatang,
  totalLabServer = null,
  totalSesiSelesai = 0,
  waktuSekarang = new Date(),
}: HitungOverviewLabInput): LabOverviewSummary {
  const nowMs = waktuSekarang.getTime();
  const praktikanUnikGlobal = new Set<string>();
  const praktikanPerLab = new Map<string, Set<string>>();

  for (const anggota of keanggotaanPraktikan) {
    const kunciUnik = anggota.userId.trim() || anggota.nim.trim() || anggota.id;
    if (!kunciUnik) continue;

    praktikanUnikGlobal.add(kunciUnik);

    const labId = anggota.laboratoriumId.trim();
    if (!labId) continue;
    let himpunanLab = praktikanPerLab.get(labId);
    if (!himpunanLab) {
      himpunanLab = new Set<string>();
      praktikanPerLab.set(labId, himpunanLab);
    }
    himpunanLab.add(kunciUnik);
  }

  const sesiPerLab = new Map<string, Sesi[]>();
  for (const sesi of sesiAktifDanMendatang) {
    if (sesi.status === 'ditutup') continue;
    const lab = cocokkanLabUntukSesi(sesi, daftarLab);
    if (!lab) continue;

    const daftar = sesiPerLab.get(lab.id);
    if (daftar) {
      daftar.push(sesi);
    } else {
      sesiPerLab.set(lab.id, [sesi]);
    }
  }

  let jumlahLabAktif = 0;
  let jumlahLabTerjadwal = 0;
  let jumlahLabTersedia = 0;

  const daftarStatusLab: LabActivityItem[] = daftarLab.map((lab) => {
    const sesiLab = [...(sesiPerLab.get(lab.id) ?? [])].sort((a, b) =>
      a.waktuMulai.localeCompare(b.waktuMulai)
    );

    const sesiDibuka = sesiLab.find((s) => s.status === 'dibuka');
    const sesiDalamSlot = sesiLab.find((s) => {
      if (s.status !== 'belum_dibuka') return false;
      const mulaiMs = Date.parse(s.waktuMulai);
      const selesaiMs = Date.parse(s.waktuSelesai);
      return (
        !Number.isNaN(mulaiMs) &&
        !Number.isNaN(selesaiMs) &&
        mulaiMs <= nowMs &&
        nowMs <= selesaiMs
      );
    });

    const sesiAktif = sesiDibuka ?? sesiDalamSlot ?? null;
    const batasMulaiMs = sesiAktif
      ? Math.max(nowMs, Date.parse(sesiAktif.waktuMulai) || nowMs)
      : nowMs;

    const antreanBerikutnya = sesiLab.filter((s) => {
      if (s.status !== 'belum_dibuka') return false;
      if (sesiAktif && s.id === sesiAktif.id) return false;
      const mulaiMs = Date.parse(s.waktuMulai);
      const selesaiMs = Date.parse(s.waktuSelesai);
      if (Number.isNaN(mulaiMs)) return false;
      return (
        mulaiMs >= batasMulaiMs ||
        (!sesiAktif && !Number.isNaN(selesaiMs) && selesaiMs > nowMs)
      );
    });

    const sesiBerikutnya = antreanBerikutnya[0] ?? null;

    let statusKegiatan: LabActivityStatus = 'tersedia';
    if (sesiAktif) {
      statusKegiatan = 'aktif';
      jumlahLabAktif += 1;
    } else if (sesiBerikutnya) {
      statusKegiatan = 'terjadwal';
      jumlahLabTerjadwal += 1;
    } else {
      jumlahLabTersedia += 1;
    }

    return {
      laboratorium: lab,
      statusKegiatan,
      jumlahPraktikan: praktikanPerLab.get(lab.id)?.size ?? 0,
      sesiAktif,
      sesiBerikutnya,
      jumlahAntreanSesi: antreanBerikutnya.length,
    };
  });

  daftarStatusLab.sort((a, b) => {
    const selisihPrioritas =
      URUTAN_PRIORITAS_STATUS[a.statusKegiatan] - URUTAN_PRIORITAS_STATUS[b.statusKegiatan];
    if (selisihPrioritas !== 0) return selisihPrioritas;
    return a.laboratorium.nama.localeCompare(b.laboratorium.nama, 'id');
  });

  const totalLaboratorium =
    daftarLab.length > 0 ? daftarLab.length : (totalLabServer ?? 0);

  return {
    totalLaboratorium,
    totalPraktikanUnik: praktikanUnikGlobal.size,
    jumlahLabAktif,
    jumlahLabTerjadwal,
    jumlahLabTersedia,
    totalSesiSelesai,
    daftarStatusLab,
  };
}
