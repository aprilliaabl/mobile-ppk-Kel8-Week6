import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { PRAKTO } from '../../components/AuthShell';
import { BannerKondisiPerangkat } from '../../components/BannerKondisiPerangkat';
import { LoadingState } from '../../components/StateView';
import { ToastStatusSesi } from '../../components/ToastStatusSesi';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrentUser } from '../../hooks/use-current-user';

export default function PraktikanLayout() {
  const { currentUser, loading, activeRole } = useAuth();
  const praktikan = useCurrentUser('praktikan');

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: PRAKTO.bg, justifyContent: 'center' }}>
        <StatusBar style="dark" />
        <LoadingState />
      </View>
    );
  }
  // Penjaga rute: hanya akun yang sedang memakai peran praktikan.
  if (!currentUser || activeRole !== 'praktikan') return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <StatusBar style="dark" />
      <BannerKondisiPerangkat periksaLokasi={true} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: PRAKTO.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sesi/[id]" />
        <Stack.Screen name="pembayaran" />
        <Stack.Screen name="bayar/[tagihanId]" />
      </Stack>
      <ToastStatusSesi kelasList={praktikan.kelasList ?? []} />
    </View>
  );
}
