import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RiwayatPembayaran } from '../../../constants/types';
import { useAuth } from '../../../contexts/AuthContext';
import {
  apakahFirebaseKeuanganSiap,
  langgananPembayaranTerverifikasi,
  muatSnapshotPembayaranTerverifikasi,
  terjemahkanGalatKeuangan,
} from '../services/financialMonitoringService';
import type {
  FinancialFilterParams,
  MonthlyFinancialGroup,
  VerifiedFinancialSummary,
  VerifiedFineItem,
} from '../types';
import { olahDataKeuanganTerverifikasi } from '../utils/financialUtils';

export interface HasilUseVerifiedFines {
  riwayat: VerifiedFineItem[];
  ringkasan: VerifiedFinancialSummary;
  grupBulanan: MonthlyFinancialGroup[];
  opsiMetodeTersedia: string[];
  labelPeriodeAktif: string;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  muatUlang: () => void;
  segarkan: () => Promise<void>;
}

/**
 * Custom hook untuk FR-10 Financial Monitoring (khusus role Aslab).
 * Hanya berlangganan dan mengolah data denda dari pembayaran Midtrans berstatus terverifikasi (`LUNAS`).
 */
export function useVerifiedFines(opsiFilter?: FinancialFilterParams): HasilUseVerifiedFines {
  const { activeRole } = useAuth();
  const isAslab = activeRole === 'aslab';
  const siapFirebase = apakahFirebaseKeuanganSiap();

  const periode = opsiFilter?.periode ?? 'semua';
  const metode = opsiFilter?.metode ?? 'semua';
  const kataKunci = opsiFilter?.kataKunci ?? '';

  const [daftarMentah, setDaftarMentah] = useState<RiwayatPembayaran[]>([]);
  const [kunciSiap, setKunciSiap] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(() =>
    siapFirebase
      ? null
      : 'Konfigurasi Firebase belum lengkap. Periksa pengaturan environment aplikasi.'
  );
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [waktuTickMs, setWaktuTickMs] = useState<number>(() => Date.now());

  const mountedRef = useRef<boolean>(true);
  const refreshSeqRef = useRef<number>(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!apakahFirebaseKeuanganSiap() || !isAslab) {
      return;
    }

    let aktif = true;
    refreshSeqRef.current += 1;

    const unsubscribe = langgananPembayaranTerverifikasi(
      (daftar) => {
        if (!aktif) return;
        setDaftarMentah(daftar);
        setKunciSiap(reloadKey);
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
      unsubscribe();
    };
  }, [isAslab, reloadKey]);

  // Perbarui acuan kalender WIB setiap 60 detik agar batas Hari Ini / Bulan Ini tetap akurat.
  useEffect(() => {
    const timer = setInterval(() => {
      setWaktuTickMs(Date.now());
    }, 60_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const muatUlang = useCallback(() => {
    if (!apakahFirebaseKeuanganSiap() || !isAslab) return;
    setError(null);
    setKunciSiap(null);
    setWaktuTickMs(Date.now());
    setReloadKey((k) => k + 1);
  }, [isAslab]);

  const segarkan = useCallback(async () => {
    if (!apakahFirebaseKeuanganSiap() || !isAslab) return;

    if (error !== null) {
      muatUlang();
      return;
    }

    const nomorPermintaan = ++refreshSeqRef.current;
    setRefreshing(true);
    setWaktuTickMs(Date.now());

    try {
      const terbaru = await muatSnapshotPembayaranTerverifikasi();
      if (!mountedRef.current || nomorPermintaan !== refreshSeqRef.current) {
        return;
      }
      setDaftarMentah(terbaru);
      setKunciSiap(reloadKey);
      setError(null);
    } catch (err) {
      if (!mountedRef.current || nomorPermintaan !== refreshSeqRef.current) {
        return;
      }
      setError(terjemahkanGalatKeuangan(err));
    } finally {
      if (mountedRef.current && nomorPermintaan === refreshSeqRef.current) {
        setRefreshing(false);
      }
    }
  }, [error, isAslab, muatUlang, reloadKey]);

  const acuanSekarang = useMemo(() => new Date(waktuTickMs), [waktuTickMs]);

  const hasilOlah = useMemo(
    () =>
      olahDataKeuanganTerverifikasi(
        isAslab ? daftarMentah : [],
        { periode, metode, kataKunci },
        acuanSekarang
      ),
    [isAslab, daftarMentah, periode, metode, kataKunci, acuanSekarang]
  );

  const errorEfektif = !isAslab
    ? 'Halaman pemantauan keuangan hanya dapat diakses oleh peran Aslab.'
    : error;

  const loading =
    siapFirebase && isAslab && errorEfektif === null && kunciSiap !== reloadKey;

  return {
    riwayat: hasilOlah.riwayatTerfilter,
    ringkasan: hasilOlah.ringkasan,
    grupBulanan: hasilOlah.grupBulanan,
    opsiMetodeTersedia: hasilOlah.opsiMetodeTersedia,
    labelPeriodeAktif: hasilOlah.labelPeriodeAktif,
    loading,
    refreshing,
    error: errorEfektif,
    muatUlang,
    segarkan,
  };
}
