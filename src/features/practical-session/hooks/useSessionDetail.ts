import { useCallback, useEffect, useState } from 'react';
import type { Sesi } from '../../../constants/types';
import { langgananDetailSesiAsprak } from '../services/asprakClassScheduleService';

interface DetailState {
  key: string;
  sesi: Sesi | null;
  ready: boolean;
  error: string | null;
  dariCache: boolean;
  tertunda: boolean;
}

/**
 * Hook real-time detail satu sesi praktikum Asprak (FR-11 / FR-13).
 * Listener otomatis dibersihkan saat `sesiId` berubah atau komponen unmount.
 */
export function useSessionDetail(sesiId: string | undefined) {
  const [tick, setTick] = useState(0);
  const activeKey = `${sesiId ?? ''}::${tick}`;
  const [state, setState] = useState<DetailState>({
    key: '',
    sesi: null,
    ready: false,
    error: null,
    dariCache: false,
    tertunda: false,
  });

  useEffect(() => {
    if (!sesiId) return;
    let aktif = true;
    const stop = langgananDetailSesiAsprak(sesiId, {
      onData: (sesi, meta) => {
        if (!aktif) return;
        setState({ key: activeKey, sesi, ready: true, error: null, ...meta });
      },
      onError: (pesan) => {
        if (!aktif) return;
        setState((prev) => ({ ...prev, key: activeKey, ready: true, error: pesan }));
      },
    });
    return () => {
      aktif = false;
      stop();
    };
  }, [sesiId, activeKey]);

  const muatUlang = useCallback(() => setTick((t) => t + 1), []);
  const sesuai = state.key === activeKey;

  return {
    sesi: sesuai ? state.sesi : null,
    loading: !!sesiId && (!sesuai || !state.ready),
    error: sesuai ? state.error : null,
    dariCache: sesuai && state.dariCache,
    tertunda: sesuai && state.tertunda,
    muatUlang,
  };
}
