import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import type { Anggota, DataSesi, Laboratorium, Sesi } from '../../../constants/types';
import { susunJadwalTerpantau } from '../../schedule-monitoring/utils/scheduleMonitoringUtils';
import {
  hapusSesiTanggungJawabAsprak,
  langgananMasterLaboratoriumAsprak,
  langgananRosterPraktikanAsprak,
  langgananSesiTanggungJawabAsprak,
  tambahSesiTanggungJawabAsprak,
  ubahSesiTanggungJawabAsprak,
} from '../services/asprakClassScheduleService';
import type {
  AsprakClassSummary,
  AsprakLabAssignment,
  AsprakOverviewMetrics,
  AsprakScheduleSnapshotMeta,
} from '../types';
import {
  ekstrakPenugasanAsprak,
  hitungMetrikOverviewAsprak,
  susunDaftarKelasAsprak,
  urutkanSesiAsprak,
} from '../utils/asprakResponsibilityUtils';

interface InternalScheduleState {
  subscriptionKey: string;
  sesiReady: boolean;
  rosterReady: boolean;
  labReady: boolean;
  sesiList: Sesi[];
  rosterList: Anggota[];
  labList: Laboratorium[];
  meta: AsprakScheduleSnapshotMeta;
  error: string | null;
}

const META_AWAL: AsprakScheduleSnapshotMeta = {
  dariCache: false,
  tertundaIds: new Set<string>(),
};

/**
 * Custom hook pengelolaan daftar kelas, jadwal, dan sesi praktikum yang menjadi tanggung jawab Asprak (FR-11).
 * Seluruh pembacaan difilter di level query Firestore dan dibersihkan saat unmount / perubahan penugasan.
 */
export function useAsprakClasses() {
  const { keanggotaan, loading: authLoading } = useAuth();
  const [refreshTick, setRefreshTick] = useState(0);

  const penugasan: AsprakLabAssignment[] = useMemo(
    () => ekstrakPenugasanAsprak(keanggotaan),
    [keanggotaan]
  );

  const penugasanKey = useMemo(
    () => penugasan.map((p) => p.key).join('|'),
    [penugasan]
  );

  const activeSubscriptionKey = `${penugasanKey}::${refreshTick}`;

  const [state, setState] = useState<InternalScheduleState>(() => ({
    subscriptionKey: '',
    sesiReady: false,
    rosterReady: false,
    labReady: false,
    sesiList: [],
    rosterList: [],
    labList: [],
    meta: META_AWAL,
    error: null,
  }));

  useEffect(() => {
    if (authLoading) return;

    let aktif = true;

    const stopSesi = langgananSesiTanggungJawabAsprak(penugasan, {
      onData: (daftarSesi, meta) => {
        if (!aktif) return;
        setState((prev) => {
          const base =
            prev.subscriptionKey === activeSubscriptionKey
              ? prev
              : {
                  subscriptionKey: activeSubscriptionKey,
                  sesiReady: false,
                  rosterReady: false,
                  labReady: false,
                  sesiList: [],
                  rosterList: [],
                  labList: prev.labList,
                  meta: META_AWAL,
                  error: null,
                };
          return {
            ...base,
            sesiReady: true,
            sesiList: daftarSesi,
            meta,
            error: null,
          };
        });
      },
      onError: (pesanError) => {
        if (!aktif) return;
        setState((prev) => ({
          ...prev,
          subscriptionKey: activeSubscriptionKey,
          sesiReady: true,
          error: pesanError,
        }));
      },
    });

    const stopRoster = langgananRosterPraktikanAsprak(penugasan, {
      onData: (daftarPraktikan) => {
        if (!aktif) return;
        setState((prev) => {
          const base =
            prev.subscriptionKey === activeSubscriptionKey
              ? prev
              : {
                  subscriptionKey: activeSubscriptionKey,
                  sesiReady: false,
                  rosterReady: false,
                  labReady: false,
                  sesiList: [],
                  rosterList: [],
                  labList: prev.labList,
                  meta: META_AWAL,
                  error: null,
                };
          return {
            ...base,
            rosterReady: true,
            rosterList: daftarPraktikan,
          };
        });
      },
      onError: (pesanError) => {
        if (!aktif) return;
        setState((prev) => ({
          ...prev,
          subscriptionKey: activeSubscriptionKey,
          rosterReady: true,
          error: prev.error ?? pesanError,
        }));
      },
    });

    const stopLab = langgananMasterLaboratoriumAsprak({
      onData: (daftarLab) => {
        if (!aktif) return;
        setState((prev) => {
          const base =
            prev.subscriptionKey === activeSubscriptionKey
              ? prev
              : {
                  subscriptionKey: activeSubscriptionKey,
                  sesiReady: false,
                  rosterReady: false,
                  labReady: false,
                  sesiList: [],
                  rosterList: [],
                  labList: [],
                  meta: META_AWAL,
                  error: null,
                };
          return {
            ...base,
            labReady: true,
            labList: daftarLab,
          };
        });
      },
      onError: (pesanError) => {
        if (!aktif) return;
        setState((prev) => ({
          ...prev,
          subscriptionKey: activeSubscriptionKey,
          labReady: true,
          error: prev.error ?? pesanError,
        }));
      },
    });

    return () => {
      aktif = false;
      stopSesi();
      stopRoster();
      stopLab();
    };
  }, [activeSubscriptionKey, authLoading, penugasan]);

  const dataSesuaiKey = state.subscriptionKey === activeSubscriptionKey;
  const loading =
    authLoading ||
    !dataSesuaiKey ||
    (!state.error && (!state.sesiReady || !state.rosterReady || !state.labReady));

  const error = dataSesuaiKey ? state.error : null;
  const rawSesi = useMemo(
    () => (dataSesuaiKey ? state.sesiList : []),
    [dataSesuaiKey, state.sesiList]
  );
  const rosterPraktikan = useMemo(
    () => (dataSesuaiKey ? state.rosterList : []),
    [dataSesuaiKey, state.rosterList]
  );
  const daftarLabSemua = state.labList;

  const daftarSesi = useMemo(() => urutkanSesiAsprak(rawSesi), [rawSesi]);

  const daftarLabTanggungJawab = useMemo(() => {
    const allowedLabIds = new Set(penugasan.map((p) => p.laboratoriumId));
    return daftarLabSemua.filter((lab) => allowedLabIds.has(lab.id));
  }, [daftarLabSemua, penugasan]);

  const daftarKelas: AsprakClassSummary[] = useMemo(
    () => susunDaftarKelasAsprak(penugasan, daftarLabSemua, rosterPraktikan, daftarSesi),
    [penugasan, daftarLabSemua, rosterPraktikan, daftarSesi]
  );

  const metrik: AsprakOverviewMetrics = useMemo(
    () => hitungMetrikOverviewAsprak(penugasan, daftarKelas, rosterPraktikan, daftarSesi),
    [penugasan, daftarKelas, rosterPraktikan, daftarSesi]
  );

  const jadwalTerpantau = useMemo(
    () => susunJadwalTerpantau(daftarSesi, daftarLabSemua),
    [daftarSesi, daftarLabSemua]
  );

  const defaultPesertaPerKelas = useMemo(() => {
    const map: Record<string, number> = {};
    for (const kls of daftarKelas) {
      if (kls.jumlahPraktikanTerdaftar > 0) {
        map[kls.key] = kls.jumlahPraktikanTerdaftar;
      }
    }
    return map;
  }, [daftarKelas]);

  const dapatkanOpsiKelasUntukLab = useCallback(
    (labId?: string): { value: string; label: string }[] => {
      const targetLabIds = labId
        ? [labId]
        : penugasan.map((p) => p.laboratoriumId);

      const semuaKelasDiTarget = penugasan.some(
        (p) => targetLabIds.includes(p.laboratoriumId) && p.semuaKelasDiLab
      );

      const kelasSet = new Set<string>();
      for (const p of penugasan) {
        if (targetLabIds.includes(p.laboratoriumId) && p.kelas) {
          kelasSet.add(p.kelas);
        }
      }
      for (const kls of daftarKelas) {
        if (targetLabIds.includes(kls.laboratoriumId)) {
          kelasSet.add(kls.kelas);
        }
      }

      if (semuaKelasDiTarget && kelasSet.size === 0) {
        return [];
      }

      return Array.from(kelasSet)
        .sort((a, b) => a.localeCompare(b, 'id'))
        .map((k) => ({ value: k, label: `Kelas ${k}` }));
    },
    [daftarKelas, penugasan]
  );

  const muatUlang = useCallback(() => {
    setRefreshTick((c) => c + 1);
  }, []);

  const buatSesiBaru = useCallback(
    (data: DataSesi) => tambahSesiTanggungJawabAsprak(data, penugasan),
    [penugasan]
  );

  const perbaruiSesi = useCallback(
    (sesiId: string, data: Partial<DataSesi>) =>
      ubahSesiTanggungJawabAsprak(sesiId, data, penugasan),
    [penugasan]
  );

  const hapusSesi = useCallback(
    (sesiId: string) => hapusSesiTanggungJawabAsprak(sesiId),
    []
  );

  return {
    penugasan,
    belumAdaPenugasan: !authLoading && penugasan.length === 0,
    daftarKelas,
    daftarSesi,
    daftarLabTanggungJawab,
    daftarLabSemua,
    rosterPraktikan,
    jadwalTerpantau,
    metrik,
    meta: dataSesuaiKey ? state.meta : META_AWAL,
    defaultPesertaPerKelas,
    dapatkanOpsiKelasUntukLab,
    loading,
    error,
    muatUlang,
    buatSesiBaru,
    perbaruiSesi,
    hapusSesi,
  };
}
