// ============================================================
// src/hooks/useLocationTracking.ts
// Custom Hook — useLocationTracking (Adaptive distanceInterval)
// Milestone 1: Deliverable #2
//
// Hook ini mengelola siklus hidup tracking lokasi pengguna:
// - Meminta izin lokasi (Just-In-Time)
// - Memulai/menghentikan subscription expo-location
// - distanceInterval adaptif berdasarkan TrackingMode
// - Cleanup sempurna saat unmount (Zero Memory Leak)
// ============================================================

import { useEffect, useCallback, useRef } from 'react';
import * as Location from 'expo-location';
import {
  TrackingMode,
  UserLocation,
  TRACKING_DISTANCE_INTERVAL,
  TRACKING_TIME_INTERVAL,
} from '../types';
import {
  useLocationStore,
  selectTrackingMode,
  selectIsPanicActive,
} from '../store/locationStore';
import { getMockAmbulances, getMockHospitals } from '../utils/mockData';

/**
 * useLocationTracking
 *
 * Custom hook yang mengintegrasikan expo-location dengan Zustand store.
 * Menerapkan distanceInterval adaptif:
 *   - IDLE      → 50m interval (hemat baterai)
 *   - NORMAL    → 10m interval (penggunaan normal)
 *   - EMERGENCY → 1m interval (presisi maksimal saat darurat)
 *
 * @returns Object berisi fungsi untuk memulai/menghentikan tracking
 *          dan status permission.
 */
const useLocationTracking = () => {
  // ── Ambil state & actions dari Zustand store (Precision Selectors) ──
  const setUserLocation = useLocationStore((s) => s.setUserLocation);
  const setIsTracking = useLocationStore((s) => s.setIsTracking);
  const setLocationError = useLocationStore((s) => s.setLocationError);
  const setNearbyAmbulances = useLocationStore((s) => s.setNearbyAmbulances);
  const setNearbyHospitals = useLocationStore((s) => s.setNearbyHospitals);
  const trackingMode = useLocationStore(selectTrackingMode);
  const isPanicActive = useLocationStore(selectIsPanicActive);

  // ── Ref untuk menyimpan subscription (penting untuk cleanup) ──
  // Menggunakan ref agar tidak memicu re-render saat subscription berubah.
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);

  /**
   * Meminta izin lokasi dari pengguna (Just-In-Time Permission).
   * @returns true jika izin diberikan, false jika ditolak.
   */
  const requestLocationPermission = useCallback(async (): Promise<boolean> => {
    try {
      const { status: foregroundStatus } =
        await Location.requestForegroundPermissionsAsync();

      if (foregroundStatus !== 'granted') {
        setLocationError(
          'Izin lokasi diperlukan untuk menemukan layanan darurat terdekat.'
        );
        return false;
      }

      return true;
    } catch (error) {
      setLocationError('Gagal meminta izin lokasi: ' + String(error));
      return false;
    }
  }, [setLocationError]);

  /**
   * Menghentikan tracking dan membersihkan subscription.
   * Dipanggil saat komponen unmount atau mode berubah.
   * WAJIB dipanggil untuk mencegah memory leak.
   */
  const stopTracking = useCallback(() => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }
    setIsTracking(false);
  }, [setIsTracking]);

  /**
   * Memulai tracking lokasi dengan distanceInterval adaptif.
   * Subscription disimpan di ref untuk cleanup yang aman.
   *
   * @param mode - Mode tracking yang menentukan akurasi & interval
   */
  const startTracking = useCallback(
    async (mode: TrackingMode = 'NORMAL') => {
      // Hentikan tracking sebelumnya jika ada (hindari duplikasi)
      stopTracking();

      const hasPermission = await requestLocationPermission();
      if (!hasPermission) return;

      try {
        setIsTracking(true);
        setLocationError(null);

        // Coba ambil lokasi terakhir yang diketahui seketika (<20ms) agar UI tidak fallback ke kota lain
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
          const fastLocation: UserLocation = {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
            accuracy: lastKnown.coords.accuracy,
            altitude: lastKnown.coords.altitude,
            altitudeAccuracy: lastKnown.coords.altitudeAccuracy,
            heading: lastKnown.coords.heading,
            speed: lastKnown.coords.speed,
            timestamp: lastKnown.timestamp,
          };
          setUserLocation(fastLocation);
          setNearbyAmbulances(getMockAmbulances(fastLocation));
          setNearbyHospitals(getMockHospitals(fastLocation));
        }

        // Dapatkan lokasi presisi terkini
        const initialPosition = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const initialLocation: UserLocation = {
          latitude: initialPosition.coords.latitude,
          longitude: initialPosition.coords.longitude,
          accuracy: initialPosition.coords.accuracy,
          altitude: initialPosition.coords.altitude,
          altitudeAccuracy: initialPosition.coords.altitudeAccuracy,
          heading: initialPosition.coords.heading,
          speed: initialPosition.coords.speed,
          timestamp: initialPosition.timestamp,
        };

        setUserLocation(initialLocation);

        // Update data ambulans & rumah sakit berdasarkan lokasi awal
        setNearbyAmbulances(getMockAmbulances(initialLocation));
        setNearbyHospitals(getMockHospitals(initialLocation));

        // Konfigurasi akurasi berdasarkan mode tracking
        const accuracy =
          mode === 'EMERGENCY'
            ? Location.Accuracy.BestForNavigation
            : mode === 'NORMAL'
            ? Location.Accuracy.High
            : Location.Accuracy.Balanced;

        // Mulai subscription lokasi dengan distanceInterval adaptif
        // Ini adalah subscription yang harus di-cleanup saat unmount
        locationSubscriptionRef.current = await Location.watchPositionAsync(
          {
            accuracy,
            distanceInterval: TRACKING_DISTANCE_INTERVAL[mode], // Adaptif: 1m/10m/50m
            timeInterval: TRACKING_TIME_INTERVAL[mode],         // Adaptif: 1s/5s/30s
          },
          (position) => {
            const newLocation: UserLocation = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              altitude: position.coords.altitude,
              altitudeAccuracy: position.coords.altitudeAccuracy,
              heading: position.coords.heading,
              speed: position.coords.speed,
              timestamp: position.timestamp,
            };

            // Update store lokasi
            setUserLocation(newLocation);

            // Update ambulans & rumah sakit terdekat berdasarkan lokasi baru
            // (hanya update setiap perubahan lokasi untuk efisiensi)
            setNearbyAmbulances(getMockAmbulances(newLocation));
            setNearbyHospitals(getMockHospitals(newLocation));
          }
        );
      } catch (error) {
        setIsTracking(false);
        setLocationError(
          'Gagal memulai tracking lokasi: ' + String(error)
        );
      }
    },
    [
      stopTracking,
      requestLocationPermission,
      setIsTracking,
      setLocationError,
      setUserLocation,
      setNearbyAmbulances,
      setNearbyHospitals,
    ]
  );

  // ── Efek: Restart tracking saat mode berubah ──────────────
  // Ketika trackingMode berubah (mis. NORMAL → EMERGENCY saat panic),
  // restart subscription dengan distanceInterval yang sesuai.
  useEffect(() => {
    if (trackingMode !== 'IDLE') {
      startTracking(trackingMode);
    } else {
      stopTracking();
    }

    // Cleanup: hentikan subscription saat komponen unmount
    // atau sebelum efek ini dijalankan ulang
    return () => {
      stopTracking();
    };
  }, [trackingMode]); // eslint-disable-line react-hooks/exhaustive-deps
  // Note: startTracking & stopTracking sengaja tidak dimasukkan
  // ke deps array untuk menghindari infinite loop.

  return {
    startTracking,
    stopTracking,
    requestLocationPermission,
  };
};

export default useLocationTracking;

