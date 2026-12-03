import NetInfo from '@react-native-community/netinfo';
import { useEffect, useRef, useState } from 'react';

export type SyncBannerMode = 'online' | 'offline' | 'syncing' | 'reconnected';

export interface NetworkSyncState {
  mode: SyncBannerMode;
  isOffline: boolean;
  isSyncing: boolean;
}

/**
 * Hook pemantau status koneksi jaringan dan sinkronisasi Firestore (FR-13):
 * - Memantau NetInfo secara real-time dengan cleanup.
 * - Menerapkan debounce 1,5 detik pada `dariCache` agar transisi cache lokal -> server tidak berkedip.
 * - Menampilkan notifikasi singkat saat perangkat kembali online setelah terputus.
 */
export function useNetworkSyncState(params: {
  dariCache: boolean;
  tertunda?: boolean;
}): NetworkSyncState {
  const { dariCache, tertunda = false } = params;

  const [deviceOffline, setDeviceOffline] = useState(false);
  const [cacheConfirmed, setCacheConfirmed] = useState(false);
  const [reconnectedVisible, setReconnectedVisible] = useState(false);
  const pernahOfflineRef = useRef(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((netState) => {
      const offline =
        netState.isConnected === false || netState.isInternetReachable === false;
      setDeviceOffline(offline);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!dariCache) {
      const resetTimer = setTimeout(() => setCacheConfirmed(false), 0);
      return () => clearTimeout(resetTimer);
    }
    const debounceTimer = setTimeout(() => setCacheConfirmed(true), 1500);
    return () => clearTimeout(debounceTimer);
  }, [dariCache]);

  const isOffline = deviceOffline || (dariCache && cacheConfirmed);

  useEffect(() => {
    if (isOffline) {
      pernahOfflineRef.current = true;
      return;
    }
    if (!pernahOfflineRef.current) return;
    pernahOfflineRef.current = false;

    const showTimer = setTimeout(() => setReconnectedVisible(true), 0);
    const hideTimer = setTimeout(() => setReconnectedVisible(false), 3200);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [isOffline]);

  const mode: SyncBannerMode = isOffline
    ? 'offline'
    : tertunda
      ? 'syncing'
      : reconnectedVisible
        ? 'reconnected'
        : 'online';

  return {
    mode,
    isOffline,
    isSyncing: tertunda && !isOffline,
  };
}
