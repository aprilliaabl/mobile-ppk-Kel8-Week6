import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeaderCard, StatBox } from '../../../components/HeaderCard';
import { Ikon } from '../../../components/Ikon'; // Pastikan path Ikon benar
import { useLaboratoriumList } from '../../../constants/laboratoriumStore';
import { MAX_W, W } from '../../../constants/warna';
import { useSemuaAnggota } from '../../../hooks/use-anggota';
import { useCurrentUser } from '../../../hooks/use-current-user';

export default function DashboardAslab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useCurrentUser('aslab');
  const labs = useLaboratoriumList();
  const { anggota } = useSemuaAnggota();

  const praktikan = anggota.filter((a) => a.role === 'praktikan').length;
  const asprak = anggota.filter((a) => a.role === 'asprak').length;

  const menuItems = [
    {
      label: 'Laboratorium',
      desc: 'Atur koordinat, radius & grace period',
      ikon: 'lab', // Ganti dengan nama ikon yang valid di komponen Ikon kamu
      warna: W.blue,
      bg: W.blueSoft,
      rute: { pathname: '/aslab/kelola', params: { seg: 'laboratorium' } }
    },
    {
      label: 'Anggota & Import',
      desc: 'Distribusi praktikan, asprak & import CSV',
      ikon: 'grup', // Ganti dengan nama ikon yang valid
      warna: W.green,
      bg: W.greenSoft,
      rute: { pathname: '/aslab/kelola', params: { seg: 'anggota' } }
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: W.bg }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 }]}
    >
      <View style={styles.inner}>
        <HeaderCard
          badge="ASLAB"
          title={`Halo, ${user.nama.split(' ')[0] || user.nama}`}
          subtitle="Ringkasan data laboratorium dan anggota."
        >
          <View style={styles.stats}>
            <StatBox label="Lab" value={labs.length} color={W.text} />
            <StatBox label="Praktikan" value={praktikan} color={W.green} />
            <StatBox label="Asprak" value={asprak} color={W.blue} />
          </View>
        </HeaderCard>

        <Text style={styles.sectionTitle}>Menu Utama</Text>
        
        <View style={styles.grid}>
          {menuItems.map((item, index) => (
            <Pressable
              key={index}
              onPress={() => router.push(item.rute as never)}
              style={({ pressed }) => [
                styles.widget,
                pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] }
              ]}
            >
              <View style={[styles.iconWrapper, { backgroundColor: item.bg }]}>
                <Ikon nama={item.ikon as any} size={28} color={item.warna} />
              </View>
              <View style={styles.widgetText}>
                <Text style={styles.widgetTitle}>{item.label}</Text>
                <Text style={styles.widgetDesc}>{item.desc}</Text>
              </View>
              <Ikon nama="panah" size={16} color={W.sub} />
            </Pressable>
          ))}
        </View>

        {/* Widget Informasi Tambahan (Opsional) */}
        <View style={styles.infoCard}>
          <Ikon nama="peringatan" size={20} color={W.amber} />
          <Text style={styles.infoText}>
            Pastikan koordinat laboratorium sudah dikalibrasi sebelum sesi praktikum dibuka.
          </Text>
        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, flexGrow: 1 },
  inner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', gap: 16 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: W.text, marginTop: 8 },
  
  // Style untuk Grid & Widget
  grid: { gap: 12 },
  widget: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: W.card,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: W.line,
    gap: 14,
  },
  iconWrapper: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetText: { flex: 1, gap: 4 },
  widgetTitle: { fontSize: 15, fontWeight: '800', color: W.text },
  widgetDesc: { fontSize: 12, color: W.sub, lineHeight: 17 },
  
  // Style untuk Info Card
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245,158,11,0.12)',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: W.amber,
    gap: 12,
    marginTop: 8,
  },
  infoText: { flex: 1, fontSize: 12, color: W.amber, fontWeight: '600', lineHeight: 18 },
});