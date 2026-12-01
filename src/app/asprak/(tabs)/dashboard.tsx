import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/Button';
import { KontrolSesi } from '../../../components/KontrolSesi';
import { HeaderCard, StatBox } from '../../../components/HeaderCard';
import { StatusBadge } from '../../../components/StatusBadge';
import { useSesiList } from '../../../constants/sesiStore';
import { W } from '../../../constants/warna';
import { useCurrentUser } from '../../../hooks/use-current-user';

export default function DashboardAsprak() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser('asprak');
  const sesiList = useSesiList();
  const sesi = sesiList.find((s) => s.status === 'dibuka') ?? sesiList.find((s) => s.status === 'belum_dibuka') ?? sesiList[0];
  const dibuka = sesiList.filter((s) => s.status === 'dibuka').length;
  const selesai = sesiList.filter((s) => s.status === 'ditutup').length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: W.bg }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 }]}
    >
      <View style={styles.inner}>
        <HeaderCard badge="ASPRAK" title={`Halo, ${user.nama.split(' ')[0] || user.nama}`} subtitle="Kelola sesi praktikum yang menjadi tanggung jawabmu." />
        <View style={styles.stats}>
          <StatBox label="Total sesi" value={sesiList.length} />
          <StatBox label="Dibuka" value={dibuka} color={W.green} />
          <StatBox label="Selesai" value={selesai} color={W.red} />
        </View>

        {!sesi ? (
          <View style={styles.card}>
            <Text style={styles.title}>Belum ada sesi</Text>
            <Text style={styles.desc}>Sesi praktikum yang ditugaskan akan tampil di sini.</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{sesi.nama}</Text>
                <Text style={styles.desc}>Kelas {sesi.kelas} • {sesi.ruang}</Text>
              </View>
              <StatusBadge status={sesi.status} />
            </View>
            <KontrolSesi sesi={sesi} mode="ganda" />
          </View>
        )}

        <Button label="Lihat semua jadwal" variant="outline" onPress={() => router.push('/asprak/beranda' as never)} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14 },
  stats: { flexDirection: 'row', gap: 10 },
  card: { backgroundColor: W.card, borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: W.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 16, fontWeight: '800', color: W.text },
  desc: { fontSize: 13, color: W.sub, lineHeight: 19 },
});
