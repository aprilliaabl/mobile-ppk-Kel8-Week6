import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Laboratorium, Sesi } from '../../../constants/types';
import {
  ambilHitunganRingkasServer,
  apakahFirebaseSiap,
  langgananOverviewLaboratorium,
  terjemahkanGalatOverview,
} from '../services/labOverviewService';
import type { LabOverviewSummary, PraktikanLabMembership } from '../types';
import { hitungRingkasanOverviewLab } from '../utils/labOverviewUtils';

interface StatusSiapSumber {
  lab: boolean;
  praktikan: boolean;
  sesi: boolean;
}

const SUMBER_AWAL: StatusSiapSumber = {
  lab: false,
  praktikan: false,
  sesi: false,
};

export interface HasilUseLabOverview {
  overview: LabOverviewSummary;
  acuanSekarang: Date;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  muatUlang: () => void;
  segarkan: () => Promise<void>;
}

/**
 * Custom hook untuk FR-07 Laboratory Overview.
 * Memisahkan langganan real-time Firestore, agregasi count server, dan kalkulasi murni dari komponen layar.
 */
export function useLabOverview(): HasilUseLabOverview {
  const firebaseSiap = apakahFirebaseSiap();

  const [daftarLab, setDaftarLab] = useState<Laboratorium[]>([]);
  const [keanggotaanPraktikan, setKeanggotaanPraktikan] = useState<PraktikanLabMembership[]>([]);
  const [sesiAktifDanMendatang, setSesiAktifDanMendatang] = useState<Sesi[]>([]);
  const [hitunganServer, setHitunganServer] = useState<{
    totalLab: number | null;
    totalSesiSelesai: number;
  }>({
    totalLab: null,
    totalSesiSelesai: 0,
  });
  const [siapSumber, setSiapSumber] = useState<StatusSiapSumber>(SUMBER_AWAL);
  const [error, setError] = useState<string | null>(() =>
    firebaseSiap
      ? null
      : 'Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.'
  );
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [waktuTickMs, setWaktuTickMs] = useState<number>(() => Date.now());

  const mountedRef = useRef<boolean>(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!apakahFirebaseSiap()) {
      return;
    }

    let aktif = true;

    void ambilHitunganRingkasServer()
      .then((hasil) => {
        if (!aktif) return;
        setHitunganServer({
          totalLab: hasil.totalLab,
          totalSesiSelesai: hasil.totalSesiSelesai,
        });
      })
      .catch(() => {
        // Kegagalan koneksi utama ditangani secara terpusat oleh listener onSnapshot di bawah.
      });

    const unsubscribe = langgananOverviewLaboratorium({
      onLaboratorium: (daftar) => {
        if (!aktif) return;
        setDaftarLab(daftar);
        setSiapSumber((prev) => (prev.lab ? prev : { ...prev, lab: true }));
        setError(null);
      },
      onKeanggotaanPraktikan: (daftar) => {
        if (!aktif) return;
        setKeanggotaanPraktikan(daftar);
        setSiapSumber((prev) => (prev.praktikan ? prev : { ...prev, praktikan: true }));
        setError(null);
      },
      onSesiAktifDanMendatang: (daftar) => {
        if (!aktif) return;
        setSesiAktifDanMendatang(daftar);
        setSiapSumber((prev) => (prev.sesi ? prev : { ...prev, sesi: true }));
        setError(null);
      },
      onError: (pesan) => {
        if (!aktif) return;
        setError(pesan);
        setRefreshing(false);
      },
    });

    return () => {
      aktif = false;
      unsubscribe();
    };
  }, [reloadKey]);

  // Evaluasi ulang status slot waktu aktif secara berkala setiap 30 detik.
  useEffect(() => {
    const timer = setInterval(() => {
      setWaktuTickMs(Date.now());
    }, 30_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const muatUlang = useCallback(() => {
    if (!apakahFirebaseSiap()) return;
    setError(null);
    setSiapSumber(SUMBER_AWAL);
    setWaktuTickMs(Date.now());
    setReloadKey((k) => k + 1);
  }, []);

  const segarkan = useCallback(async () => {
    if (!apakahFirebaseSiap()) return;

    if (error !== null) {
      muatUlang();
      return;
    }

    setRefreshing(true);
    setWaktuTickMs(Date.now());
    try {
      const hasil = await ambilHitunganRingkasServer();
      if (!mountedRef.current) return;
      setHitunganServer({
        totalLab: hasil.totalLab,
        totalSesiSelesai: hasil.totalSesiSelesai,
      });
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(terjemahkanGalatOverview(err));
    } finally {
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [error, muatUlang]);

  const acuanSekarang = useMemo(() => new Date(waktuTickMs), [waktuTickMs]);

  const overview = useMemo(
    () =>
      hitungRingkasanOverviewLab({
        daftarLab,
        keanggotaanPraktikan,
        sesiAktifDanMendatang,
        totalLabServer: hitunganServer.totalLab,
        totalSesiSelesai: hitunganServer.totalSesiSelesai,
        waktuSekarang: acuanSekarang,
      }),
    [daftarLab, keanggotaanPraktikan, sesiAktifDanMendatang, hitunganServer, acuanSekarang]
  );

  const loading =
    firebaseSiap &&
    error === null &&
    (!siapSumber.lab || !siapSumber.praktikan || !siapSumber.sesi);

  return {
    overview,
    acuanSekarang,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  };
}
