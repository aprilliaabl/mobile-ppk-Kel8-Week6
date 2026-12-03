import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Laboratorium, Sesi } from '../../../constants/types';
import {
  apakahFirebaseRiwayatSiap,
  langgananMasterLabAktivitas,
  langgananSesiBerdasarkanCakupan,
  muatSnapshotAktivitasCakupan,
  terjemahkanGalatRiwayat,
} from '../services/activityHistoryService';
import type {
  ActivityFilterSummary,
  ActivityHistoryFilterParams,
  DateRangeWindowWib,
  LabActivityRecord,
} from '../types';
import {
  hitungRentangPeriodeWib,
  olahDaftarKegiatanLaboratorium,
} from '../utils/activityFilterUtils';

export interface HasilUseActivityHistory {
  daftarKegiatan: LabActivityRecord[];
  ringkasan: ActivityFilterSummary;
  daftarLab: Laboratorium[];
  infoRentang: DateRangeWindowWib | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  muatUlang: () => void;
  segarkan: () => Promise<void>;
}

/**
 * Custom hook untuk filter kegiatan (hari/minggu/bulan) dan riwayat kegiatan laboratorium (FR-09).
 * Menangani pembatalan langganan serta mencegah race condition ketika filter diganti secara cepat.
 */
export function useActivityHistory(
  params: ActivityHistoryFilterParams
): HasilUseActivityHistory {
  const siapFirebase = apakahFirebaseRiwayatSiap();
  const { mode, cakupan, laboratoriumId = 'semua', kataKunci = '' } = params;

  const [daftarLab, setDaftarLab] = useState<Laboratorium[]>([]);
  const [daftarSesi, setDaftarSesi] = useState<Sesi[]>([]);
  const [labSiap, setLabSiap] = useState<boolean>(false);
  const [kunciSesiSiap, setKunciSesiSiap] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(() =>
    siapFirebase
      ? null
      : 'Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.'
  );
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [waktuTickMs, setWaktuTickMs] = useState<number>(() => Date.now());

  const kunciAktif = `${cakupan}:${reloadKey}`;

  const mountedRef = useRef<boolean>(true);
  const refreshSeqRef = useRef<number>(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Langganan daftar master laboratorium (sekali selama layar hidup atau saat reload manual).
  useEffect(() => {
    if (!apakahFirebaseRiwayatSiap()) {
      return;
    }

    let aktif = true;
    const unsubLab = langgananMasterLabAktivitas(
      (labs) => {
        if (!aktif) return;
        setDaftarLab(labs);
        setLabSiap(true);
      },
      (pesan) => {
        if (!aktif) return;
        setError(pesan);
      }
    );

    return () => {
      aktif = false;
      unsubLab();
    };
  }, [reloadKey]);

  // Langganan sesi sesuai cakupan periode aktif, otomatis membatalkan query sebelumnya saat filter berubah cepat.
  useEffect(() => {
    if (!apakahFirebaseRiwayatSiap()) {
      return;
    }

    let aktif = true;
    refreshSeqRef.current += 1;
    const acuanQuery = new Date();

    const unsubSesi = langgananSesiBerdasarkanCakupan(
      cakupan,
      acuanQuery,
      (sesiList) => {
        if (!aktif) return;
        setDaftarSesi(sesiList);
        setKunciSesiSiap(kunciAktif);
        setError(null);
      },
      (pesan) => {
        if (!aktif) return;
        setError(pesan);
        setRefreshing(false);
      }
    );

    return () => {
      aktif = false;
      unsubSesi();
    };
  }, [cakupan, reloadKey, kunciAktif]);

  // Evaluasi ulang status siklus kegiatan terhadap jam sekarang setiap 60 detik.
  useEffect(() => {
    const timer = setInterval(() => {
      setWaktuTickMs(Date.now());
    }, 60_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const muatUlang = useCallback(() => {
    if (!apakahFirebaseRiwayatSiap()) return;
    setError(null);
    setKunciSesiSiap(null);
    setWaktuTickMs(Date.now());
    setReloadKey((k) => k + 1);
  }, []);

  const segarkan = useCallback(async () => {
    if (!apakahFirebaseRiwayatSiap()) return;

    if (error !== null) {
      muatUlang();
      return;
    }

    const nomorPermintaan = ++refreshSeqRef.current;
    setRefreshing(true);
    const acuanBaru = new Date();
    setWaktuTickMs(acuanBaru.getTime());

    try {
      const sesiTerbaru = await muatSnapshotAktivitasCakupan(cakupan, acuanBaru);
      if (!mountedRef.current || nomorPermintaan !== refreshSeqRef.current) {
        return;
      }
      setDaftarSesi(sesiTerbaru);
      setKunciSesiSiap(kunciAktif);
      setError(null);
    } catch (err) {
      if (!mountedRef.current || nomorPermintaan !== refreshSeqRef.current) {
        return;
      }
      setError(terjemahkanGalatRiwayat(err));
    } finally {
      if (mountedRef.current && nomorPermintaan === refreshSeqRef.current) {
        setRefreshing(false);
      }
    }
  }, [cakupan, error, kunciAktif, muatUlang]);

  const acuanSekarang = useMemo(() => new Date(waktuTickMs), [waktuTickMs]);

  const infoRentang = useMemo(
    () =>
      cakupan === 'semua_riwayat'
        ? null
        : hitungRentangPeriodeWib(cakupan, acuanSekarang),
    [cakupan, acuanSekarang]
  );

  const terolah = useMemo(
    () =>
      olahDaftarKegiatanLaboratorium({
        daftarSesi,
        daftarLab,
        mode,
        laboratoriumId,
        kataKunci,
        acuanSekarang,
      }),
    [daftarSesi, daftarLab, mode, laboratoriumId, kataKunci, acuanSekarang]
  );

  const sesiSiap = kunciSesiSiap === kunciAktif;
  const loading = siapFirebase && error === null && (!labSiap || !sesiSiap);

  return {
    daftarKegiatan: terolah.daftar,
    ringkasan: terolah.ringkasan,
    daftarLab,
    infoRentang,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  };
}
