import { Tabs } from 'expo-router/js-tabs';
import { PRAKTO } from '../../../components/AuthShell';
import { PraktoTabBar, type PraktoTabItem } from '../../../components/PraktoTabBar';

const TAB_CONFIG: Record<string, PraktoTabItem> = {
  dashboard: { label: 'Home', ikon: 'beranda' },
  riwayat: { label: 'Rekap', ikon: 'riwayat' },
  beranda: { label: 'Jadwal', ikon: 'jadwal' },
  peta: { label: 'Peta', ikon: 'peta' },
  akun: { label: 'Profil', ikon: 'akun' },
};

/** Lima tab Asprak dengan floating pill navbar (Home, Rekap, Jadwal, Peta, Profil). */
export default function AsprakTabs() {
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <PraktoTabBar {...props} tabs={TAB_CONFIG} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: PRAKTO.bg },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Home' }} />
      <Tabs.Screen name="riwayat" options={{ title: 'Rekap' }} />
      <Tabs.Screen name="beranda" options={{ title: 'Jadwal' }} />
      <Tabs.Screen name="peta" options={{ title: 'Peta' }} />
      <Tabs.Screen name="akun" options={{ title: 'Profil' }} />
    </Tabs>
  );
}
