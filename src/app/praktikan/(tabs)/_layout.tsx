import { Tabs } from 'expo-router/js-tabs';
import { PRAKTO } from '../../../components/AuthShell';
import { PraktoTabBar, type PraktoTabItem } from '../../../components/PraktoTabBar';

const TAB_CONFIG: Record<string, PraktoTabItem> = {
  beranda: { label: 'Home', ikon: 'beranda' },
  riwayat: { label: 'Rekap', ikon: 'riwayat' },
  jadwal: { label: 'Jadwal', ikon: 'jadwal' },
  peta: { label: 'Peta', ikon: 'peta' },
  akun: { label: 'Profil', ikon: 'akun' },
};

/** Lima tab utama Praktikan dengan floating pill navbar (Home, Rekap, Jadwal, Peta, Profil). Halaman Presensi dibuka dari sesi aktif. */
export default function PraktikanTabs() {
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <PraktoTabBar {...props} tabs={TAB_CONFIG} hideOnRoutes={['presensi']} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: PRAKTO.bg },
      }}
    >
      <Tabs.Screen name="beranda" options={{ title: 'Home' }} />
      <Tabs.Screen name="riwayat" options={{ title: 'Rekap' }} />
      <Tabs.Screen name="jadwal" options={{ title: 'Jadwal' }} />
      <Tabs.Screen name="peta" options={{ title: 'Peta' }} />
      <Tabs.Screen name="akun" options={{ title: 'Profil' }} />
      <Tabs.Screen name="presensi" options={{ href: null }} />
    </Tabs>
  );
}
