
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Appearance } from 'react-native';

import FCMInitializer from '../components/FCMInitializer';
import { W } from '../constants/warna';
import { AuthProvider } from '../contexts/AuthContext';

// Seluruh aplikasi memakai tema Prakto terang yang konsisten.
if (typeof Appearance.setColorScheme === 'function') {
  Appearance.setColorScheme('light');
}

export default function RootLayout() {
  return (
    <AuthProvider>
      {/* Inisialisasi layanan Firebase Cloud Messaging */}
      <FCMInitializer />

      <StatusBar style="dark" />

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: W.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="aslab" />
        <Stack.Screen name="asprak" />
        <Stack.Screen name="praktikan" />
      </Stack>
    </AuthProvider>
  );
}