// ============================================================
// src/store/locationStore.ts
// Zustand UDF Store — LBS & Location State Management
// Milestone 1: Arsitektur Global State (Single Source of Truth)
//
// Pola UDF (Unidirectional Data Flow):
//   Action → Store → Selector → UI
// Tidak ada Direct State Mutation dari luar store.
// ============================================================

import { create } from 'zustand';
import { LocationState, UserLocation, TrackingMode, AmbulanceUnit, Hospital } from '../types';

/**
 * locationStore — store tunggal untuk semua state LBS & peta.
 *
 * Prinsip Zustand UDF yang diterapkan:
 * 1. Single Source of Truth: semua state lokasi terpusat di sini.
 * 2. Precision Selectors: komponen hanya subscribe ke slice yang dibutuhkan
 *    (cegah re-render tidak perlu).
 * 3. No Direct Mutation: perubahan state hanya lewat action yang terdefinisi.
 */
export const useLocationStore = create<LocationState>((set) => ({
  // ── Initial State ──────────────────────────────────────────
  userLocation: null,
  trackingMode: 'IDLE',
  isTracking: false,
  locationError: null,
  nearbyAmbulances: [],
  nearestAmbulance: null,
  nearbyHospitals: [],
  nearestHospital: null,
  isPanicActive: false,
  panicTimestamp: null,

  // ── Actions ───────────────────────────────────────────────

  /**
   * Memperbarui lokasi pengguna dari hook useLocationTracking.
   * Otomatis menghitung nearestAmbulance dari array nearbyAmbulances.
   */
  setUserLocation: (location: UserLocation) =>
    set((state) => ({
      userLocation: location,
      locationError: null,
      // Update jarak terdekat saat lokasi berubah
      nearestAmbulance:
        state.nearbyAmbulances.length > 0
          ? state.nearbyAmbulances[0]
          : null,
      nearestHospital:
        state.nearbyHospitals.length > 0
          ? state.nearbyHospitals[0]
          : null,
    })),

  /**
   * Mengubah mode tracking — mengatur distanceInterval adaptif.
   * EMERGENCY → distanceInterval: 1m | NORMAL → 10m | IDLE → 50m
   */
  setTrackingMode: (mode: TrackingMode) => set({ trackingMode: mode }),

  /** Mengatur status aktif/tidaknya tracking lokasi */
  setIsTracking: (isTracking: boolean) => set({ isTracking }),

  /** Menyimpan pesan error lokasi untuk ditampilkan di UI */
  setLocationError: (error: string | null) => set({ locationError: error }),

  /**
   * Memperbarui daftar ambulans terdekat (sudah diurutkan by distanceKm).
   * Precision Selector: nearestAmbulance selalu = index 0.
   */
  setNearbyAmbulances: (ambulances: AmbulanceUnit[]) =>
    set({
      nearbyAmbulances: ambulances,
      nearestAmbulance: ambulances.length > 0 ? ambulances[0] : null,
    }),

  /**
   * Memperbarui daftar rumah sakit terdekat (sudah diurutkan by distanceKm).
   * Precision Selector: nearestHospital selalu = index 0.
   */
  setNearbyHospitals: (hospitals: Hospital[]) =>
    set({
      nearbyHospitals: hospitals,
      nearestHospital: hospitals.length > 0 ? hospitals[0] : null,
    }),

  /**
   * Mengaktifkan Panic Mode — mengubah tracking ke EMERGENCY mode
   * dan mencatat timestamp aktivasi.
   */
  activatePanic: () =>
    set({
      isPanicActive: true,
      panicTimestamp: Date.now(),
      trackingMode: 'EMERGENCY',
    }),

  /**
   * Menonaktifkan Panic Mode — kembali ke NORMAL tracking.
   */
  deactivatePanic: () =>
    set({
      isPanicActive: false,
      panicTimestamp: null,
      trackingMode: 'NORMAL',
    }),
}));

// ── Precision Selectors ────────────────────────────────────
// Gunakan selector ini di komponen untuk mencegah re-render berlebihan.
// Contoh: const userLocation = useLocationStore(selectUserLocation);

export const selectUserLocation = (state: LocationState) => state.userLocation;
export const selectTrackingMode = (state: LocationState) => state.trackingMode;
export const selectIsTracking = (state: LocationState) => state.isTracking;
export const selectIsPanicActive = (state: LocationState) => state.isPanicActive;
export const selectNearbyAmbulances = (state: LocationState) => state.nearbyAmbulances;
export const selectNearestAmbulance = (state: LocationState) => state.nearestAmbulance;
export const selectNearbyHospitals = (state: LocationState) => state.nearbyHospitals;
export const selectNearestHospital = (state: LocationState) => state.nearestHospital;
export const selectLocationError = (state: LocationState) => state.locationError;

