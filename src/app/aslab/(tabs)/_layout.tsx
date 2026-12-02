import { Tabs } from 'expo-router/js-tabs';
import { PRAKTO } from '../../../components/AuthShell';
import { PraktoTabBar, type PraktoTabItem } from '../../../components/PraktoTabBar';

const TAB_CONFIG: Record<string, PraktoTabItem> = {
  dashboard: { label: 'Home', ikon: 'beranda' },
  kelola: { label: 'Kelola', ikon: 'sliders' },
  peta: { label: 'Peta', ikon: 'peta' },
  akun: { label: 'Profil', ikon: 'akun' },
};

/** Empat tab Aslab dengan floating pill navbar (Home, Kelola, Peta, Profil). Sub-rute laboratorium & distribusi tetap dapat dibuka langsung. */
export default function AslabTabs() {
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
      <Tabs.Screen name="kelola" options={{ title: 'Kelola' }} />
      <Tabs.Screen name="peta" options={{ title: 'Peta' }} />
      <Tabs.Screen name="akun" options={{ title: 'Profil' }} />
      <Tabs.Screen name="laboratorium" options={{ href: null }} />
      <Tabs.Screen name="distribusi" options={{ href: null }} />
      <Tabs.Screen name="denda" options={{ href: null }} />
    </Tabs>
  );
}
