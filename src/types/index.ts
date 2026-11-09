// ============================================================
// src/types/index.ts
// Global Type Definitions — Smart Health Emergency Response
// Milestone 1: LBS & Interactive Mapping Engine
// ============================================================

/**
 * Koordinat geografis (latitude, longitude)
 */
export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Data lokasi pengguna real-time dari expo-location
 */
export interface UserLocation extends Coordinates {
  accuracy: number | null;
  altitude: number | null;
  altitudeAccuracy: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

/**
 * Mode akurasi tracking lokasi — adaptif berdasarkan situasi
 */
export type TrackingMode = 'NORMAL' | 'EMERGENCY' | 'IDLE';

/**
 * Konfigurasi distanceInterval adaptif berdasarkan mode tracking
 * - NORMAL: update setiap 10 meter (hemat baterai)
 * - EMERGENCY: update setiap 1 meter (presisi maksimal)
 * - IDLE: update setiap 50 meter (minimal)
 */
export const TRACKING_DISTANCE_INTERVAL: Record<TrackingMode, number> = {
  NORMAL: 10,
  EMERGENCY: 1,
  IDLE: 50,
} as const;

/**
 * Konfigurasi timeInterval adaptif berdasarkan mode tracking (ms)
 */
export const TRACKING_TIME_INTERVAL: Record<TrackingMode, number> = {
  NORMAL: 5000,
  EMERGENCY: 1000,
  IDLE: 30000,
} as const;

/**
 * Status ambulans real-time
 */
export type AmbulanceStatus = 'AVAILABLE' | 'ON_MISSION' | 'RETURNING' | 'OFFLINE';

/**
 * Data unit ambulans terdekat
 */
export interface AmbulanceUnit {
  id: string;
  plateNumber: string;
  driverName: string;
  status: AmbulanceStatus;
  location: Coordinates;
  distanceKm: number; // dihitung dengan Haversine
  estimatedArrivalMinutes: number;
  hospitalName: string;
  phoneNumber: string;
}

/**
 * Data rumah sakit / fasilitas kesehatan
 */
export interface Hospital {
  id: string;
  name: string;
  address: string;
  location: Coordinates;
  phone: string;
  emergencyPhone: string;
  distanceKm: number; // dihitung dengan Haversine
  isInsideGeofence: boolean; // apakah dalam radius geofencing
  availableBeds: number;
  hasICU: boolean;
  hasTraumaCenter: boolean;
}

/**
 * State Zustand untuk modul LBS & Mapping (Milestone 1)
 */
export interface LocationState {
  // State lokasi pengguna
  userLocation: UserLocation | null;
  trackingMode: TrackingMode;
  isTracking: boolean;
  locationError: string | null;

  // State unit ambulans terdekat
  nearbyAmbulances: AmbulanceUnit[];
  nearestAmbulance: AmbulanceUnit | null;

  // State rumah sakit terdekat
  nearbyHospitals: Hospital[];
  nearestHospital: Hospital | null;

  // State darurat
  isPanicActive: boolean;
  panicTimestamp: number | null;

  // Actions
  setUserLocation: (location: UserLocation) => void;
  setTrackingMode: (mode: TrackingMode) => void;
  setIsTracking: (isTracking: boolean) => void;
  setLocationError: (error: string | null) => void;
  setNearbyAmbulances: (ambulances: AmbulanceUnit[]) => void;
  setNearbyHospitals: (hospitals: Hospital[]) => void;
  activatePanic: () => void;
  deactivatePanic: () => void;
}

