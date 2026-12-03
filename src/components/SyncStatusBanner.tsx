import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SyncBannerMode } from '../features/practical-session/hooks/useNetworkSyncState';
import { PRAKTO } from './AuthShell';
import { Ikon } from './Ikon';

export interface SyncStatusBannerProps {
  mode: SyncBannerMode;
  onRetry?: () => void;
}

function SyncStatusBannerBase({ mode, onRetry }: SyncStatusBannerProps) {
  if (mode === 'online') return null;

  if (mode === 'reconnected') {
    return (
      <View style={[styles.banner, styles.bannerSuccess]} accessibilityRole="alert">
        <Ikon nama="centang" size={16} color={PRAKTO.green} />
        <Text style={[styles.text, { color: PRAKTO.green }]}>
          Koneksi tersambung kembali. Data sesi dan presensi disinkronkan secara real-time.
        </Text>
      </View>
    );
  }

  if (mode === 'syncing') {
    return (
      <View style={[styles.banner, styles.bannerSync]} accessibilityRole="alert">
        <Ikon nama="segarkan" size={15} color={PRAKTO.primary} />
        <Text style={[styles.text, { color: PRAKTO.primary }]}>
          Menyinkronkan perubahan sesi ke server dan perangkat praktikan…
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.banner, styles.bannerOffline]} accessibilityRole="alert">
      <Ikon nama="peringatan" size={16} color={PRAKTO.amber} />
      <Text style={[styles.text, { color: PRAKTO.amber }]}>
        Koneksi terputus. Menampilkan data tersimpan dan akan disinkronkan otomatis saat kembali online.
      </Text>
      {onRetry && (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.retryText}>Coba</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Banner indikator status sinkronisasi real-time & koneksi jaringan reusable (FR-13). */
export const SyncStatusBanner = memo(SyncStatusBannerBase);

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerOffline: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
  },
  bannerSync: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderColor: PRAKTO.greenBorder,
  },
  bannerSuccess: {
    backgroundColor: PRAKTO.greenSoft,
    borderColor: PRAKTO.greenBorder,
  },
  text: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
  },
  retryText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: PRAKTO.amber,
  },
});
