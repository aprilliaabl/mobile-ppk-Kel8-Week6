import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { PRAKTO } from '../../components/AuthShell';
import { LoadingState } from '../../components/StateView';
import { useAuth } from '../../contexts/AuthContext';

/** Root stack untuk Aslab dengan penjaga peran dan tema editorial Prakto. */
export default function AslabLayout() {
  const { currentUser, loading, activeRole } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: PRAKTO.bg,
          justifyContent: 'center',
        }}
      >
        <StatusBar style="dark" />
        <LoadingState />
      </View>
    );
  }

  if (!currentUser || activeRole !== 'aslab') {
    return <Redirect href="/" />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: PRAKTO.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="riwayat" />
        <Stack.Screen name="jadwal" />
        <Stack.Screen name="keuangan" />
      </Stack>
    </View>
  );
}