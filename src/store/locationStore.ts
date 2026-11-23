// ============================================================
// src/store/locationStore.ts
// Zustand UDF Store — Terpadu (Milestone 1 + Milestone 2)
//
// Prinsip Zustand UDF:
// 1. Single Source of Truth
// 2. Precision Selectors (cegah unnecessary re-renders)
// 3. Immutability (no direct state mutation)
// ============================================================

import { create } from 'zustand';
import {
  AppState,
  UserLocation,
  TrackingMode,
  AmbulanceUnit,
  Hospital,
  MedicalProfile,
  EmergencyContact,
  MedicalDocument,
} from '../types';

export const useAppStore = create<AppState>((set) => ({
  // ── Initial State M1 (LBS & Mapping) ───────────────────────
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

  // ── Initial State M2 (Secure & Scoped Storage) ────────────
  medicalProfile: null,
  emergencyContacts: [],
  medicalDocuments: [],
  isSecurityUnlocked: true,
  isStorageLoading: false,

  // ── Initial State Theme & Emergency Signal ────────────────
  themeMode: 'light',
  isSirenActive: false,

  // ── Actions M1 ─────────────────────────────────────────────
  setUserLocation: (location: UserLocation) =>
    set((state) => ({
      userLocation: location,
      locationError: null,
      nearestAmbulance:
        state.nearbyAmbulances.length > 0 ? state.nearbyAmbulances[0] : null,
      nearestHospital:
        state.nearbyHospitals.length > 0 ? state.nearbyHospitals[0] : null,
    })),

  setTrackingMode: (mode: TrackingMode) => set({ trackingMode: mode }),

  setIsTracking: (isTracking: boolean) => set({ isTracking }),

  setLocationError: (error: string | null) => set({ locationError: error }),

  setNearbyAmbulances: (ambulances: AmbulanceUnit[]) =>
    set({
      nearbyAmbulances: ambulances,
      nearestAmbulance: ambulances.length > 0 ? ambulances[0] : null,
    }),

  setNearbyHospitals: (hospitals: Hospital[]) =>
    set({
      nearbyHospitals: hospitals,
      nearestHospital: hospitals.length > 0 ? hospitals[0] : null,
    }),

  activatePanic: () =>
    set({
      isPanicActive: true,
      panicTimestamp: Date.now(),
      trackingMode: 'EMERGENCY',
    }),

  deactivatePanic: () =>
    set({
      isPanicActive: false,
      panicTimestamp: null,
      trackingMode: 'NORMAL',
    }),

  // ── Actions M2 ─────────────────────────────────────────────
  setMedicalProfile: (profile: MedicalProfile | null) =>
    set({ medicalProfile: profile }),

  setEmergencyContacts: (contacts: EmergencyContact[]) =>
    set({ emergencyContacts: contacts }),

  addEmergencyContact: (contact: EmergencyContact) =>
    set((state) => ({
      emergencyContacts: [contact, ...state.emergencyContacts],
    })),

  removeEmergencyContact: (id: string) =>
    set((state) => ({
      emergencyContacts: state.emergencyContacts.filter((c) => c.id !== id),
    })),

  setMedicalDocuments: (docs: MedicalDocument[]) =>
    set({ medicalDocuments: docs }),

  addMedicalDocument: (doc: MedicalDocument) =>
    set((state) => ({
      medicalDocuments: [doc, ...state.medicalDocuments],
    })),

  removeMedicalDocument: (id: string) =>
    set((state) => ({
      medicalDocuments: state.medicalDocuments.filter((d) => d.id !== id),
    })),

  setSecurityUnlocked: (unlocked: boolean) =>
    set({ isSecurityUnlocked: unlocked }),

  setStorageLoading: (loading: boolean) =>
    set({ isStorageLoading: loading }),

  // ── Actions Theme & Emergency Signal ─────────────────────
  toggleThemeMode: () =>
    set((state) => ({
      themeMode: state.themeMode === 'light' ? 'dark' : 'light',
    })),

  setThemeMode: (mode: 'light' | 'dark') =>
    set({ themeMode: mode }),

  toggleSiren: () =>
    set((state) => ({ isSirenActive: !state.isSirenActive })),
}));

// Backward compatibility alias
export const useLocationStore = useAppStore;

// ── Precision Selectors ──────────────────────────────────────
export const selectUserLocation = (state: AppState) => state.userLocation;
export const selectTrackingMode = (state: AppState) => state.trackingMode;
export const selectIsTracking = (state: AppState) => state.isTracking;
export const selectIsPanicActive = (state: AppState) => state.isPanicActive;
export const selectNearbyAmbulances = (state: AppState) => state.nearbyAmbulances;
export const selectNearestAmbulance = (state: AppState) => state.nearestAmbulance;
export const selectNearbyHospitals = (state: AppState) => state.nearbyHospitals;
export const selectNearestHospital = (state: AppState) => state.nearestHospital;
export const selectLocationError = (state: AppState) => state.locationError;

// Selectors M2
export const selectMedicalProfile = (state: AppState) => state.medicalProfile;
export const selectEmergencyContacts = (state: AppState) => state.emergencyContacts;
export const selectMedicalDocuments = (state: AppState) => state.medicalDocuments;
export const selectIsSecurityUnlocked = (state: AppState) => state.isSecurityUnlocked;
export const selectIsStorageLoading = (state: AppState) => state.isStorageLoading;
export const selectThemeMode = (state: AppState) => state.themeMode;
export const selectIsSirenActive = (state: AppState) => state.isSirenActive;
