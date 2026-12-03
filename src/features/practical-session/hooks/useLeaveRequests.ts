import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PengajuanIzin } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';
import {
  langgananIzinSesi,
  prosesPengajuanIzinAtomik,
} from '../services/sessionAttendanceService';
import { urutkanPengajuanIzin } from '../utils/attendanceUtils';

interface LeaveState {
  key: string;
  ready: boolean;
  list: PengajuanIzin[];
  dariCache: boolean;
  tertunda: boolean;
  error: string | null;
}

const STATE_AWAL: LeaveState = {
  key: '',
  ready: false,
  list: [],
  dariCache: false,
  tertunda: false,
  error: null,
};

/**
 * Custom hook pemantauan dan pemrosesan pengajuan izin praktikan untuk satu sesi (FR-12).
 * Listener terarah pada `sesiId` dan dibersihkan otomatis saat unmount atau ganti sesi.
 */
export function useLeaveRequests(sesiId: string | undefined) {
  const asprak = useCurrentUser('asprak');
  const [tick, setTick] = useState(0);
  const activeKey = `${sesiId ?? ''}::${tick}`;
  const [state, setState] = useState<LeaveState>(STATE_AWAL);

  useEffect(() => {
    if (!sesiId) return;
    let aktif = true;
    const stop = langgananIzinSesi(sesiId, {
      onData: (list, meta) => {
        if (!aktif) return;
        setState({
          key: activeKey,
          ready: true,
          list,
          dariCache: meta.dariCache,
          tertunda: meta.tertunda,
          error: null,
        });
      },
      onError: (pesan) => {
        if (!aktif) return;
        setState((prev) => ({
          ...prev,
          key: activeKey,
          ready: true,
          error: pesan,
        }));
      },
    });
    return () => {
      aktif = false;
      stop();
    };
  }, [activeKey, sesiId]);

  const sesuai = state.key === activeKey;
  const daftarIzin = useMemo(
    () => (sesuai ? urutkanPengajuanIzin(state.list) : []),
    [sesuai, state.list]
  );

  const ringkasan = useMemo(() => {
    let pending = 0;
    let disetujui = 0;
    let ditolak = 0;
    for (const item of daftarIzin) {
      if (item.status === 'pending') pending += 1;
      else if (item.status === 'disetujui') disetujui += 1;
      else ditolak += 1;
    }
    return { pending, disetujui, ditolak };
  }, [daftarIzin]);

  const prosesIzin = useCallback(
    async (izin: PengajuanIzin, keputusan: 'disetujui' | 'ditolak') => {
      await prosesPengajuanIzinAtomik({
        izinId: izin.id,
        sesiId: izin.sesiId,
        praktikanId: izin.praktikanId,
        keputusan,
        asprak,
      });
    },
    [asprak]
  );

  const muatUlang = useCallback(() => setTick((t) => t + 1), []);

  return {
    daftarIzin,
    pendingCount: ringkasan.pending,
    disetujuiCount: ringkasan.disetujui,
    ditolakCount: ringkasan.ditolak,
    loading: !!sesiId && (!sesuai || !state.ready),
    error: sesuai ? state.error : null,
    dariCache: sesuai && state.dariCache,
    tertunda: sesuai && state.tertunda,
    prosesIzin,
    muatUlang,
  };
}
