import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CatatanPresensi } from '../../../constants/presensiStore';
import type { Anggota, PengajuanIzin, Sesi, TagihanDenda } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';
import {
  langgananDendaSesi,
  langgananIzinSesi,
  langgananPresensiSesi,
  langgananRosterSesi,
  ubahStatusPresensiPraktikan,
} from '../services/sessionAttendanceService';
import type {
  SessionAttendanceRow,
  SessionAttendanceSummary,
  TargetStatusPresensiAsprak,
} from '../types';
import {
  gabungkanPresensiKelas,
  hitungRingkasanPresensiSesi,
} from '../utils/attendanceUtils';

interface AttendanceState {
  key: string;
  presensiReady: boolean;
  izinReady: boolean;
  rosterReady: boolean;
  dendaReady: boolean;
  presensiList: CatatanPresensi[];
  izinList: PengajuanIzin[];
  rosterList: Anggota[];
  dendaList: TagihanDenda[];
  dariCache: boolean;
  tertunda: boolean;
  presensiError: string | null;
  izinError: string | null;
  dendaError: string | null;
  rosterError: string | null;
}

const STATE_AWAL: AttendanceState = {
  key: '',
  presensiReady: false,
  izinReady: false,
  rosterReady: false,
  dendaReady: false,
  presensiList: [],
  izinList: [],
  rosterList: [],
  dendaList: [],
  dariCache: false,
  tertunda: false,
  presensiError: null,
  izinError: null,
  dendaError: null,
  rosterError: null,
};

/**
 * Custom hook pemantauan dan pengelolaan presensi seluruh praktikan pada satu sesi (FR-12).
 * Listener hanya berlangganan pada dokumen terkait `sesi.id` dan dibersihkan saat unmount/ganti sesi.
 */
export function useAttendance(sesi: Sesi | null | undefined) {
  const asprak = useCurrentUser('asprak');
  const [tick, setTick] = useState(0);

  const sesiId = sesi?.id ?? '';
  const labId = sesi?.laboratoriumId ?? '';
  const kelas = sesi?.kelas ?? '';
  const activeKey = `${sesiId}::${labId}::${kelas}::${tick}`;

  const [state, setState] = useState<AttendanceState>(STATE_AWAL);

  useEffect(() => {
    if (!sesiId) return;
    let aktif = true;
    const punyaLab = !!labId && !!kelas;

    const buatBase = (prev: AttendanceState): AttendanceState =>
      prev.key === activeKey
        ? prev
        : {
            ...STATE_AWAL,
            key: activeKey,
            rosterReady: !punyaLab,
          };

    const stopPresensi = langgananPresensiSesi(sesiId, {
      onData: (list, meta) => {
        if (!aktif) return;
        setState((prev) => ({
          ...buatBase(prev),
          presensiReady: true,
          presensiList: list,
          dariCache: meta.dariCache,
          tertunda: meta.tertunda,
          presensiError: null,
        }));
      },
      onError: (pesan) => {
        if (!aktif) return;
        setState((prev) => ({
          ...buatBase(prev),
          presensiReady: true,
          presensiError: pesan,
        }));
      },
    });

    const stopIzin = langgananIzinSesi(sesiId, {
      onData: (list) => {
        if (!aktif) return;
        setState((prev) => ({
          ...buatBase(prev),
          izinReady: true,
          izinList: list,
          izinError: null,
        }));
      },
      onError: (pesan) => {
        if (!aktif) return;
        setState((prev) => ({
          ...buatBase(prev),
          izinReady: true,
          izinError: pesan,
        }));
      },
    });

    const stopDenda = langgananDendaSesi(sesiId, {
      onData: (list) => {
        if (!aktif) return;
        setState((prev) => ({
          ...buatBase(prev),
          dendaReady: true,
          dendaList: list,
          dendaError: null,
        }));
      },
      onError: (pesan) => {
        if (!aktif) return;
        setState((prev) => ({
          ...buatBase(prev),
          dendaReady: true,
          dendaError: pesan,
        }));
      },
    });

    const stopRoster = punyaLab
      ? langgananRosterSesi(labId, kelas, {
          onData: (list) => {
            if (!aktif) return;
            setState((prev) => ({
              ...buatBase(prev),
              rosterReady: true,
              rosterList: list,
              rosterError: null,
            }));
          },
          onError: (pesan) => {
            if (!aktif) return;
            // Roster kelas bersifat pengayaan; bila gagal, tetap tampilkan data presensi & izin sesi.
            console.warn('[useAttendance] Gagal memuat roster kelas:', pesan);
            setState((prev) => ({
              ...buatBase(prev),
              rosterReady: true,
              rosterList: [],
              rosterError: pesan,
            }));
          },
        })
      : () => {};

    return () => {
      aktif = false;
      stopPresensi();
      stopIzin();
      stopDenda();
      stopRoster();
    };
  }, [activeKey, kelas, labId, sesiId]);

  const sesuai = state.key === activeKey;
  const error = sesuai ? (state.presensiError ?? state.izinError ?? state.dendaError) : null;
  const loading =
    !!sesiId &&
    (!sesuai ||
      (!error &&
        (!state.presensiReady || !state.izinReady || !state.rosterReady || !state.dendaReady)));

  const rows: SessionAttendanceRow[] = useMemo(() => {
    if (!sesi || !sesuai) return [];
    return gabungkanPresensiKelas({
      sesi,
      rosterKelas: state.rosterList,
      presensiList: state.presensiList,
      izinList: state.izinList,
      dendaList: state.dendaList,
    });
  }, [sesi, sesuai, state.dendaList, state.izinList, state.presensiList, state.rosterList]);

  const summary: SessionAttendanceSummary = useMemo(
    () => hitungRingkasanPresensiSesi(rows, sesi?.jumlahPeserta ?? 0),
    [rows, sesi?.jumlahPeserta]
  );

  const ubahStatus = useCallback(
    async (baris: SessionAttendanceRow, statusTujuan: TargetStatusPresensiAsprak) => {
      if (!sesi) throw new Error('Data sesi belum tersedia.');
      await ubahStatusPresensiPraktikan({ sesi, baris, statusTujuan, asprak });
    },
    [asprak, sesi]
  );

  const muatUlang = useCallback(() => setTick((t) => t + 1), []);

  return {
    rows,
    summary,
    loading,
    error,
    dariCache: sesuai && state.dariCache,
    tertunda: sesuai && state.tertunda,
    ubahStatus,
    muatUlang,
  };
}
