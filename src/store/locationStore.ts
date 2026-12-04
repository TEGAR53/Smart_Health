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
  RealtimeConnectionStatus,
  OfflineQueuedEvent,
  FacilityFilterType,
  AppLifecycleState,
  CloudAuthUser,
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

  // ── Initial State M3 (Real-Time Pipeline & Offline Fallback) ─
  connectionStatus: 'ONLINE',
  isSimulatedOffline: false,
  lastSyncedAt: null,
  realtimeFeedLog: null,
  offlineQueue: [],
  searchQuery: '',
  activeFilter: 'ALL',
  appLifecycleState: 'active',

  // ── Initial State Theme & Emergency Signal ────────────────
  themeMode: 'light',
  isSirenActive: false,

  // ── Initial State Cloud Backup Opsional ───────────────────
  cloudUser: null,
  lastCloudBackupAt: null,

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

  // ── Actions M3 (Real-Time Pipeline & Offline Fallback) ─────
  setConnectionStatus: (status: RealtimeConnectionStatus) =>
    set({ connectionStatus: status }),

  setSimulatedOffline: (offline: boolean) =>
    set({
      isSimulatedOffline: offline,
      connectionStatus: offline ? 'OFFLINE_FALLBACK' : 'RECONNECTING',
    }),

  setLastSyncedAt: (timestamp: number | null) =>
    set({ lastSyncedAt: timestamp }),

  setRealtimeFeedLog: (log: string | null) =>
    set({ realtimeFeedLog: log }),

  setOfflineQueue: (queue: OfflineQueuedEvent[]) =>
    set({ offlineQueue: queue }),

  enqueueOfflineEvent: (event: OfflineQueuedEvent) =>
    set((state) => ({
      offlineQueue: [...state.offlineQueue, event],
    })),

  removeOfflineEvent: (id: string) =>
    set((state) => ({
      offlineQueue: state.offlineQueue.filter((ev) => ev.id !== id),
    })),

  clearOfflineQueue: () => set({ offlineQueue: [] }),

  setSearchQuery: (query: string) => set({ searchQuery: query }),

  setActiveFilter: (filter: FacilityFilterType) => set({ activeFilter: filter }),

  setAppLifecycleState: (lifecycle: AppLifecycleState) =>
    set({ appLifecycleState: lifecycle }),

  // ── Actions Theme & Emergency Signal ─────────────────────
  toggleThemeMode: () =>
    set((state) => ({
      themeMode: state.themeMode === 'light' ? 'dark' : 'light',
    })),

  setThemeMode: (mode: 'light' | 'dark') =>
    set({ themeMode: mode }),

  toggleSiren: () =>
    set((state) => ({ isSirenActive: !state.isSirenActive })),

  // ── Actions Cloud Backup Opsional ─────────────────────────
  setCloudUser: (user: CloudAuthUser | null) => set({ cloudUser: user }),

  setLastCloudBackupAt: (timestamp: number | null) =>
    set({ lastCloudBackupAt: timestamp }),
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

// Selectors M3
export const selectConnectionStatus = (state: AppState) => state.connectionStatus;
export const selectIsSimulatedOffline = (state: AppState) => state.isSimulatedOffline;
export const selectLastSyncedAt = (state: AppState) => state.lastSyncedAt;
export const selectRealtimeFeedLog = (state: AppState) => state.realtimeFeedLog;
export const selectOfflineQueue = (state: AppState) => state.offlineQueue;
export const selectSearchQuery = (state: AppState) => state.searchQuery;
export const selectActiveFilter = (state: AppState) => state.activeFilter;
export const selectAppLifecycleState = (state: AppState) => state.appLifecycleState;

export const selectThemeMode = (state: AppState) => state.themeMode;
export const selectIsSirenActive = (state: AppState) => state.isSirenActive;
export const selectCloudUser = (state: AppState) => state.cloudUser;
export const selectLastCloudBackupAt = (state: AppState) => state.lastCloudBackupAt;
