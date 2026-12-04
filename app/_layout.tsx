// ============================================================
// app/_layout.tsx
// Root Layout — Expo Router
// Membungkus seluruh aplikasi dengan SafeAreaProvider & StatusBar adaptif tema
// ============================================================

import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAppStore, selectThemeMode } from '../src/store/locationStore';
import AppErrorBoundary from '../src/components/ui/AppErrorBoundary';

export default function RootLayout() {
  const themeMode = useAppStore(selectThemeMode);

  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
          }}
        />
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
