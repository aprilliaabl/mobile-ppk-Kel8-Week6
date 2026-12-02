import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { Ikon } from '../../../components/Ikon';
import { ScheduleCard } from '../../../components/ScheduleCard';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { useSchedules } from '../hooks/useSchedules';

/**
 * Seksi ringkasan jadwal praktikum berlangsung & akan datang pada Home Aslab (FR-08),
 * dengan pintasan menuju halaman pemantauan jadwal penuh `/aslab/jadwal`.
 */
export function ScheduleDashboardPreview() {
  const router = useRouter();
  const { hasil, loading, error, muatUlang } = useSchedules();

  const cuplikan = [...hasil.sedangBerlangsung, ...hasil.akanDatang].slice(0, 3);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Jadwal Berlangsung & Akan Datang</Text>
          <Text style={styles.sub}>
            {loading
              ? 'Memeriksa jadwal laboratorium...'
              : `${hasil.totalBerlangsung} berlangsung • ${hasil.totalAkanDatang} akan datang (${hasil.labelJamAcuanWib})`}
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/aslab/jadwal' as never)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.seeAllBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.seeAllText}>Lihat Semua</Text>
          <Ikon nama="panahKanan" size={13} color={PRAKTO.primary} />
        </Pressable>
      </View>

      {error ? (
        <View style={styles.stateBox}>
          <ErrorState pesan={error} onCoba={muatUlang} />
        </View>
      ) : loading ? (
        <View style={styles.stateBox}>
          <LoadingState teks="Memuat jadwal praktikum..." />
        </View>
      ) : cuplikan.length === 0 ? (
        <View style={styles.stateBox}>
          <EmptyState
            ikon="jadwal"
            judul="Belum ada jadwal aktif"
            deskripsi="Tidak ada praktikum yang sedang berlangsung maupun terjadwal dalam waktu dekat."
          />
        </View>
      ) : (
        <View style={styles.list}>
          {cuplikan.map((item) => (
            <ScheduleCard
              key={item.sesi.id}
              item={item}
              compact
              onPress={() => router.push('/aslab/jadwal' as never)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  sub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  stateBox: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  list: {
    gap: 10,
  },
});
