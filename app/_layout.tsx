// ============================================================
// app/_layout.tsx
// Root Layout — Expo Router
// Membungkus seluruh aplikasi dengan SafeAreaProvider & StatusBar adaptif tema
// ============================================================

import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAppStore, selectThemeMode } from '../src/store/locationStore';

export default function RootLayout() {
  const themeMode = useAppStore(selectThemeMode);

  return (
    <SafeAreaProvider>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      />
    </SafeAreaProvider>
  );
}
