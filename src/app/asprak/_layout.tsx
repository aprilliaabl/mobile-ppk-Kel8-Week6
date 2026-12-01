import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { BannerKondisiPerangkat } from '../../components/BannerKondisiPerangkat';
import { LoadingState } from '../../components/StateView';
import { ToastStatusSesi } from '../../components/ToastStatusSesi';
import { W } from '../../constants/warna';
import { useAuth } from '../../contexts/AuthContext';

export default function AsprakLayout() {
  const { currentUser, loading, activeRole } = useAuth();

  if (loading) return <View style={{ flex: 1, backgroundColor: W.bg, justifyContent: 'center' }}><LoadingState /></View>;
  if (!currentUser || activeRole !== 'asprak') return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: W.bg }}>
      <BannerKondisiPerangkat periksaLokasi={false} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: W.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sesi/[id]" />
      </Stack>
      <ToastStatusSesi />
    </View>
  );
}
