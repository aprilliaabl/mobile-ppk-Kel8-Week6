import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Laboratorium,
  RiwayatPembayaran,
  Sesi,
  TagihanDenda,
} from '../../../constants/types';
import { useAuth } from '../../../contexts/AuthContext';
import {
  apakahFirebaseKeuanganSiap,
  langgananCatatanDendaLengkap,
  muatSnapshotCatatanDendaLengkap,
  terjemahkanGalatKeuangan,
} from '../services/financialMonitoringService';
import type {
  FineRecordDetailItem,
  FineRecordsFilterParams,
  FineStatusCounts,
  MonthlyFinancialGroup,
  VerifiedFinancialSummary,
} from '../types';
import { olahCatatanDendaLengkap } from '../utils/financialUtils';

interface StatusSumberDenda {
  kunci: number;
  denda: boolean;
  lunas: boolean;
  sesi: boolean;
  lab: boolean;
}

const SUMBER_KOSONG: StatusSumberDenda = {
  kunci: -1,
  denda: false,
  lunas: false,
  sesi: false,
  lab: false,
};

export interface HasilUseFineRecords {
  daftarCatatan: FineRecordDetailItem[];
  ringkasanKeuanganLunas: VerifiedFinancialSummary;
  grupBulananLunas: MonthlyFinancialGroup[];
  jumlahPerStatus: FineStatusCounts;
  daftarLab: Laboratorium[];
  labelPeriodeAktif: string;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  muatUlang: () => void;
  segarkan: () => Promise<void>;
}

/**
 * Custom hook untuk panel Kelola -> Denda pada peran Aslab.
 * Menggabungkan daftar catatan denda (siapa, kapan/sesi apa, di lab mana) dengan ringkasan keuangan
 * yang dihitung eksklusif hanya dari pembayaran berstatus LUNAS terverifikasi (FR-10).
 */
export function useFineRecords(
  opsiFilter?: FineRecordsFilterParams
): HasilUseFineRecords {
  const { activeRole } = useAuth();
  const isAslab = activeRole === 'aslab';
  const siapFirebase = apakahFirebaseKeuanganSiap();

  const status = opsiFilter?.status ?? 'semua';
  const laboratoriumId = opsiFilter?.laboratoriumId ?? 'semua';
  const periode = opsiFilter?.periode ?? 'semua';
  const kataKunci = opsiFilter?.kataKunci ?? '';

  const [daftarDenda, setDaftarDenda] = useState<TagihanDenda[]>([]);
  const [daftarPembayaranLunas, setDaftarPembayaranLunas] = useState<
    RiwayatPembayaran[]
  >([]);
  const [daftarSesi, setDaftarSesi] = useState<Sesi[]>([]);
  const [daftarLab, setDaftarLab] = useState<Laboratorium[]>([]);
  const [siapSumber, setSiapSumber] = useState<StatusSumberDenda>(SUMBER_KOSONG);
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

    const tandaiSiap = (bagian: 'denda' | 'lunas' | 'sesi' | 'lab') => {
      setSiapSumber((prev) => {
        const basis =
          prev.kunci === reloadKey
            ? prev
            : { kunci: reloadKey, denda: false, lunas: false, sesi: false, lab: false };
        if (basis[bagian]) return basis;
        return { ...basis, [bagian]: true };
      });
    };

    const unsubscribe = langgananCatatanDendaLengkap({
      onDenda: (list) => {
        if (!aktif) return;
        setDaftarDenda(list);
        tandaiSiap('denda');
        setError(null);
      },
      onPembayaranLunas: (list) => {
        if (!aktif) return;
        setDaftarPembayaranLunas(list);
        tandaiSiap('lunas');
        setError(null);
      },
      onSesi: (list) => {
        if (!aktif) return;
        setDaftarSesi(list);
        tandaiSiap('sesi');
        setError(null);
      },
      onLaboratorium: (list) => {
        if (!aktif) return;
        setDaftarLab(list);
        tandaiSiap('lab');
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
  }, [isAslab, reloadKey]);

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
    setSiapSumber(SUMBER_KOSONG);
    setWaktuTickMs(Date.now());
    setReloadKey((k) => k + 1);
  }, [isAslab]);

  const segarkan = useCallback(async () => {
    if (!apakahFirebaseKeuanganSiap() || !isAslab) return;

    if (error !== null) {
      muatUlang();
      return;
    }

    const seq = ++refreshSeqRef.current;
    setRefreshing(true);
    setWaktuTickMs(Date.now());

    try {
      const terbaru = await muatSnapshotCatatanDendaLengkap();
      if (!mountedRef.current || seq !== refreshSeqRef.current) return;
      setDaftarDenda(terbaru.daftarDenda);
      setDaftarPembayaranLunas(terbaru.daftarPembayaranLunas);
      setDaftarSesi(terbaru.daftarSesi);
      setDaftarLab(terbaru.daftarLab);
      setSiapSumber({
        kunci: reloadKey,
        denda: true,
        lunas: true,
        sesi: true,
        lab: true,
      });
      setError(null);
    } catch (err) {
      if (!mountedRef.current || seq !== refreshSeqRef.current) return;
      setError(terjemahkanGalatKeuangan(err));
    } finally {
      if (mountedRef.current && seq === refreshSeqRef.current) {
        setRefreshing(false);
      }
    }
  }, [error, isAslab, muatUlang, reloadKey]);

  const acuanSekarang = useMemo(() => new Date(waktuTickMs), [waktuTickMs]);

  const hasilOlah = useMemo(
    () =>
      olahCatatanDendaLengkap({
        daftarDenda: isAslab ? daftarDenda : [],
        daftarPembayaranLunas: isAslab ? daftarPembayaranLunas : [],
        daftarSesi: isAslab ? daftarSesi : [],
        daftarLab: isAslab ? daftarLab : [],
        opsiFilter: { status, laboratoriumId, periode, kataKunci },
        acuanSekarang,
      }),
    [
      isAslab,
      daftarDenda,
      daftarPembayaranLunas,
      daftarSesi,
      daftarLab,
      status,
      laboratoriumId,
      periode,
      kataKunci,
      acuanSekarang,
    ]
  );

  const errorEfektif = !isAslab
    ? 'Data catatan denda dan keuangan hanya dapat diakses oleh peran Aslab.'
    : error;

  const sudahSiapSemua =
    siapSumber.kunci === reloadKey &&
    siapSumber.denda &&
    siapSumber.lunas &&
    siapSumber.sesi &&
    siapSumber.lab;

  const loading = siapFirebase && isAslab && errorEfektif === null && !sudahSiapSemua;

  return {
    daftarCatatan: hasilOlah.daftarCatatan,
    ringkasanKeuanganLunas: hasilOlah.ringkasanKeuanganLunas,
    grupBulananLunas: hasilOlah.grupBulananLunas,
    jumlahPerStatus: hasilOlah.jumlahPerStatus,
    daftarLab,
    labelPeriodeAktif: hasilOlah.labelPeriodeAktif,
    loading,
    refreshing,
    error: errorEfektif,
    muatUlang,
    segarkan,
  };
}
