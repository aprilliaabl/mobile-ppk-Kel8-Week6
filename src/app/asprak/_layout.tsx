import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { PRAKTO } from '../../components/AuthShell';
import { LoadingState } from '../../components/StateView';
import { useAuth } from '../../contexts/AuthContext';

/** Root stack untuk Asprak dengan penjaga peran dan tema editorial Prakto. */
export default function AsprakLayout() {
  const { currentUser, loading, activeRole } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: PRAKTO.bg, justifyContent: 'center' }}>
        <StatusBar style="dark" />
        <LoadingState />
      </View>
    );
  }
  if (!currentUser || activeRole !== 'asprak') return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: PRAKTO.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sesi/[id]" />
      </Stack>
    </View>
  );
}
