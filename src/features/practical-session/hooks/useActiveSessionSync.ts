import { useEffect, useMemo, useState } from 'react';
import type { Sesi } from '../../../constants/types';
import {
  type ActiveSessionSyncSnapshot,
  langgananRingkasanSesiAktifAsprak,
} from '../services/realtimeSessionSyncService';
import { pilihSesiUntukListenerAktif } from '../utils/realtimeSyncUtils';

interface SyncHookState {
  key: string;
  data: ActiveSessionSyncSnapshot;
  error: string | null;
}

const DATA_KOSONG: ActiveSessionSyncSnapshot = {
  hadirPerSesi: {},
  izinPendingPerSesi: {},
  dariCache: false,
};

/**
 * Custom hook hemat biaya untuk memantau hitungan hadir sesi yang sedang `dibuka`
 * dan hitungan izin `pending` pada sesi tanggung jawab Asprak secara real-time (FR-13).
 */
export function useActiveSessionSync(daftarSesi: readonly Sesi[]) {
  const { sesiAktifIds, sesiPantauIzinIds } = useMemo(
    () => pilihSesiUntukListenerAktif(daftarSesi),
    [daftarSesi]
  );

  const activeKey = useMemo(
    () => `${sesiAktifIds.join(',')}::${sesiPantauIzinIds.join(',')}`,
    [sesiAktifIds, sesiPantauIzinIds]
  );

  const [state, setState] = useState<SyncHookState>({
    key: '',
    data: DATA_KOSONG,
    error: null,
  });

  useEffect(() => {
    if (sesiAktifIds.length === 0 && sesiPantauIzinIds.length === 0) {
      return;
    }

    let aktif = true;
    const stop = langgananRingkasanSesiAktifAsprak({
      sesiAktifIds,
      sesiPantauIzinIds,
      onData: (snapshot) => {
        if (!aktif) return;
        setState({ key: activeKey, data: snapshot, error: null });
      },
      onError: (pesan) => {
        if (!aktif) return;
        setState((prev) => ({ ...prev, key: activeKey, error: pesan }));
      },
    });

    return () => {
      aktif = false;
      stop();
    };
  }, [activeKey, sesiAktifIds, sesiPantauIzinIds]);

  const dataAktif = state.key === activeKey ? state.data : DATA_KOSONG;

  const totalIzinPending = useMemo(
    () => Object.values(dataAktif.izinPendingPerSesi).reduce((acc, n) => acc + n, 0),
    [dataAktif.izinPendingPerSesi]
  );

  const firstPendingSesiId = useMemo(() => {
    for (const [sid, count] of Object.entries(dataAktif.izinPendingPerSesi)) {
      if (count > 0) return sid;
    }
    return undefined;
  }, [dataAktif.izinPendingPerSesi]);

  return {
    hadirPerSesi: dataAktif.hadirPerSesi,
    izinPendingPerSesi: dataAktif.izinPendingPerSesi,
    totalIzinPending,
    firstPendingSesiId,
    dariCache: dataAktif.dariCache,
    error: state.key === activeKey ? state.error : null,
  };
}
