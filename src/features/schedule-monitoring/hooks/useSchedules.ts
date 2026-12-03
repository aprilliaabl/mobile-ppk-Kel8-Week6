import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Laboratorium, Sesi } from '../../../constants/types';
import {
  apakahFirestoreJadwalSiap,
  langgananJadwalMonitoring,
  muatSnapshotJadwalMonitoring,
  terjemahkanGalatJadwal,
} from '../services/scheduleMonitoringService';
import type { ScheduleFilterOptions, ScheduleMonitoringResult } from '../types';
import { susunJadwalTerpantau } from '../utils/scheduleMonitoringUtils';

interface StatusMuatJadwal {
  lab: boolean;
  sesi: boolean;
}

const AWAL_SIAP: StatusMuatJadwal = {
  lab: false,
  sesi: false,
};

export interface HasilUseSchedules {
  hasil: ScheduleMonitoringResult;
  daftarLab: Laboratorium[];
  acuanSekarang: Date;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  muatUlang: () => void;
  segarkan: () => Promise<void>;
}

/**
 * Custom hook pemantauan jadwal berlangsung & akan datang beserta lokasi laboratorium (FR-08).
 * Mengevaluasi ulang pembanding waktu "sekarang" secara otomatis setiap 30 detik.
 */
export function useSchedules(opsiFilter?: ScheduleFilterOptions): HasilUseSchedules {
  const siapFirebase = apakahFirestoreJadwalSiap();
  const filterLabId = opsiFilter?.laboratoriumId ?? 'semua';
  const filterKataKunci = opsiFilter?.kataKunci ?? '';
  const filterFase = opsiFilter?.fase ?? 'semua';

  const [daftarLab, setDaftarLab] = useState<Laboratorium[]>([]);
  const [daftarSesi, setDaftarSesi] = useState<Sesi[]>([]);
  const [siap, setSiap] = useState<StatusMuatJadwal>(AWAL_SIAP);
  const [error, setError] = useState<string | null>(() =>
    siapFirebase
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
    if (!apakahFirestoreJadwalSiap()) {
      return;
    }

    let aktif = true;
    const unsubscribe = langgananJadwalMonitoring({
      onLaboratorium: (labs) => {
        if (!aktif) return;
        setDaftarLab(labs);
        setSiap((prev) => (prev.lab ? prev : { ...prev, lab: true }));
        setError(null);
      },
      onSesiAktifMendatang: (sesi) => {
        if (!aktif) return;
        setDaftarSesi(sesi);
        setSiap((prev) => (prev.sesi ? prev : { ...prev, sesi: true }));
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

  // Segarkan pembanding waktu "sekarang" setiap 30 detik agar perpindahan status akan datang -> berlangsung konsisten.
  useEffect(() => {
    const timer = setInterval(() => {
      setWaktuTickMs(Date.now());
    }, 30_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const muatUlang = useCallback(() => {
    if (!apakahFirestoreJadwalSiap()) return;
    setError(null);
    setSiap(AWAL_SIAP);
    setWaktuTickMs(Date.now());
    setReloadKey((k) => k + 1);
  }, []);

  const segarkan = useCallback(async () => {
    if (!apakahFirestoreJadwalSiap()) return;

    if (error !== null) {
      muatUlang();
      return;
    }

    setRefreshing(true);
    setWaktuTickMs(Date.now());
    try {
      const terbaru = await muatSnapshotJadwalMonitoring();
      if (!mountedRef.current) return;
      setDaftarLab(terbaru.daftarLab);
      setDaftarSesi(terbaru.daftarSesi);
      setSiap({ lab: true, sesi: true });
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(terjemahkanGalatJadwal(err));
    } finally {
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [error, muatUlang]);

  const acuanSekarang = useMemo(() => new Date(waktuTickMs), [waktuTickMs]);

  const hasil = useMemo(
    () =>
      susunJadwalTerpantau(daftarSesi, daftarLab, acuanSekarang, {
        laboratoriumId: filterLabId,
        kataKunci: filterKataKunci,
        fase: filterFase,
      }),
    [daftarSesi, daftarLab, acuanSekarang, filterLabId, filterKataKunci, filterFase]
  );

  const loading = siapFirebase && error === null && (!siap.lab || !siap.sesi);

  return {
    hasil,
    daftarLab,
    acuanSekarang,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  };
}
