import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { LoadingState } from '../../components/StateView';
import { W } from '../../constants/warna';
import { useAuth } from '../../contexts/AuthContext';

export default function AslabLayout() {
  const { currentUser, loading, activeRole } = useAuth();

  if (loading) return <View style={{ flex: 1, backgroundColor: W.bg, justifyContent: 'center' }}><LoadingState /></View>;
  if (!currentUser || activeRole !== 'aslab') return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: W.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: W.bg } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </View>
  );
}
