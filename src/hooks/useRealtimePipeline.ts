// ============================================================
// src/hooks/useRealtimePipeline.ts
// Custom Hook — Real-Time Data Pipeline, Offline Fallbacks & Background Sync
// Milestone 3: Deliverable #2 & Deliverable #3
//
// Menghubungkan:
// - RealtimeEmergencyStreamManager (WebSocket / RxJS Telemetry Stream)
// - AppState Background / Foreground Task Listener
// - Graceful Offline Fallbacks & Outbox Sync Queue
// ============================================================

import { useCallback, useEffect } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import {
  useAppStore,
  selectUserLocation,
  selectConnectionStatus,
  selectIsSimulatedOffline,
  selectOfflineQueue,
  selectRealtimeFeedLog,
  selectLastSyncedAt,
} from '../store/locationStore';
import { realtimeStreamManager } from '../services/realtimeEmergencyStream';
import { AppLifecycleState, OfflineQueuedEvent } from '../types';

/**
 * Mengonversi AppStateStatus React Native ke tipe AppLifecycleState aplikasi
 */
function normalizeAppState(state: AppStateStatus): AppLifecycleState {
  if (state === 'background') return 'background';
  if (state === 'inactive') return 'inactive';
  return 'active';
}

/**
 * useRealtimePipeline
 *
 * Menjalankan real-time telemetry pipeline di root navigasi,
 * memantau AppState untuk background task processing, serta
 * mengelola koneksi terputus (Graceful Offline Fallbacks).
 */
export const useRealtimePipeline = () => {
  const userLocation = useAppStore(selectUserLocation);
  const connectionStatus = useAppStore(selectConnectionStatus);
  const isSimulatedOffline = useAppStore(selectIsSimulatedOffline);
  const offlineQueue = useAppStore(selectOfflineQueue);
  const realtimeFeedLog = useAppStore(selectRealtimeFeedLog);
  const lastSyncedAt = useAppStore(selectLastSyncedAt);

  const setNearbyAmbulances = useAppStore((s) => s.setNearbyAmbulances);
  const setNearbyHospitals = useAppStore((s) => s.setNearbyHospitals);
  const setConnectionStatus = useAppStore((s) => s.setConnectionStatus);
  const setSimulatedOffline = useAppStore((s) => s.setSimulatedOffline);
  const setLastSyncedAt = useAppStore((s) => s.setLastSyncedAt);
  const setRealtimeFeedLog = useAppStore((s) => s.setRealtimeFeedLog);
  const setOfflineQueue = useAppStore((s) => s.setOfflineQueue);
  const setAppLifecycleState = useAppStore((s) => s.setAppLifecycleState);

  useEffect(() => {
    void realtimeStreamManager.start({
      activeIntervalMs: 5000,
      backgroundIntervalMs: 15000,
      getUserLocation: () => useAppStore.getState().userLocation,
      onTelemetryReceived: (event) => {
        setNearbyAmbulances(event.ambulances);
        setNearbyHospitals(event.hospitals);
        setRealtimeFeedLog(event.message);
      },
      onConnectionChanged: (status) => {
        setConnectionStatus(status);
      },
      onQueueUpdated: (queue) => {
        setOfflineQueue(queue);
      },
      onLastSyncedUpdated: (ts) => {
        setLastSyncedAt(ts);
      },
    });

    // Listener AppState untuk menangani transisi Background <-> Foreground
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      const normalized = normalizeAppState(nextState);
      setAppLifecycleState(normalized);
      void realtimeStreamManager.handleAppStateChange(normalized);
    });

    // Listener konektivitas browser untuk platform Web
    const handleOnline = () => {
      if (!useAppStore.getState().isSimulatedOffline) {
        void realtimeStreamManager.setOfflineSimulation(false);
      }
    };
    const handleOffline = () => {
      void realtimeStreamManager.setOfflineSimulation(true);
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      appStateSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      realtimeStreamManager.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Segera sinkronkan stream ke lokasi GPS nyata begitu koordinat user didapat/berubah
  useEffect(() => {
    if (userLocation) {
      void realtimeStreamManager.syncWithUserLocation(userLocation);
    }
  }, [userLocation?.latitude, userLocation?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSimulatedOffline = useCallback(async () => {
    const nextOffline = !useAppStore.getState().isSimulatedOffline;
    setSimulatedOffline(nextOffline);
    await realtimeStreamManager.setOfflineSimulation(nextOffline);
  }, [setSimulatedOffline]);

  const dispatchEmergencySignal = useCallback(
    async (
      type: OfflineQueuedEvent['type'],
      payload: Record<string, unknown>
    ) => {
      return realtimeStreamManager.dispatchEmergencyEvent(type, payload);
    },
    []
  );

  const manualSyncQueue = useCallback(async () => {
    return realtimeStreamManager.flushOfflineQueue();
  }, []);

  return {
    connectionStatus,
    isSimulatedOffline,
    offlineQueue,
    realtimeFeedLog,
    lastSyncedAt,
    toggleSimulatedOffline,
    dispatchEmergencySignal,
    manualSyncQueue,
  };
};

export default useRealtimePipeline;
