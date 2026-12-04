// ============================================================
// src/types/index.ts
// Global Type Definitions — Smart Health Emergency Response
// Milestone 1 (LBS), Milestone 2 (Secure Storage), & Milestone 3 (RxJS + Real-Time)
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
  shortName?: string;
  address: string;
  city?: string;
  province?: string;
  location: Coordinates;
  phone: string;
  emergencyPhone: string;
  distanceKm: number; // dihitung dengan Haversine
  isInsideGeofence: boolean; // apakah dalam radius geofencing
  availableBeds: number;
  hasICU: boolean;
  hasTraumaCenter: boolean;
  source?: 'CURATED' | 'OSM_LIVE' | 'SUPABASE';
}

// ============================================================
// MILESTONE 2: SECURE DATA & OFFLINE STORAGE TYPES
// ============================================================

/**
 * Golongan Darah
 */
export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'TIDAK_TAHU';

/**
 * Rekam Medis Singkat Pengguna (Tersimpan terenkripsi hardware-backed via expo-secure-store)
 */
export interface MedicalProfile {
  nik: string; // Terenkripsi
  fullName: string;
  birthDate: string;
  bloodType: BloodType;
  allergies: string[]; // Alergi obat/makanan kritis
  chronicDiseases: string[]; // Riwayat penyakit jantung, asma, diabetes, dll.
  currentMedications: string[]; // Obat rutin
  emergencyNotes: string; // Catatan tindakan darurat khusus
  bpjsNumber?: string;
  updatedAt: number;
}

/**
 * Kontak Darurat Offline-First (Disimpan lokal & terenkripsi)
 */
export interface EmergencyContact {
  id: string;
  name: string;
  relation: string; // Keluarga, Pasangan, Rekan Kerja, Dokter Pribadi
  phoneNumber: string;
  isPrimary: boolean;
}

/**
 * Dokumen / Berkas Medis Sandbox (Disimpan via expo-file-system scoped documentDirectory)
 */
export interface MedicalDocument {
  id: string;
  fileName: string;
  fileUri: string; // file:// URI di documentDirectory sandbox
  fileSize: number;
  mimeType: string;
  category: 'KTP' | 'BPJS' | 'HASIL_LAB' | 'RESEP' | 'SURAT_RUJUKAN' | 'LAINNYA';
  uploadedAt: number;
  notes?: string;
}

/**
 * Tipe Runtime Permission Just-In-Time
 */
export type PermissionCategory = 'location' | 'camera' | 'mediaLibrary';

export interface PermissionStatusDetail {
  granted: boolean;
  canAskAgain: boolean;
  status: 'granted' | 'denied' | 'undetermined';
}

// ============================================================
// MILESTONE 3: REAL-TIME PIPELINE, RXJS & OFFLINE FALLBACK TYPES
// ============================================================

/**
 * Filter kategori fasilitas kesehatan & ambulans untuk RxJS search pipeline
 */
export type FacilityFilterType =
  | 'ALL'
  | 'AVAILABLE_AMBULANCE'
  | 'ICU_ONLY'
  | 'TRAUMA_ONLY'
  | 'GEOFENCE_ONLY';

/**
 * Payload input untuk RxJS reactive search stream
 */
export interface SearchQueryPayload {
  query: string;
  filter: FacilityFilterType;
}

/**
 * Output hasil pencarian terproses dari RxJS pipeline
 */
export interface FacilitySearchResult {
  query: string;
  filter: FacilityFilterType;
  ambulances: AmbulanceUnit[];
  hospitals: Hospital[];
  totalMatches: number;
  source: 'REALTIME_STREAM' | 'OFFLINE_CACHE';
  processedAt: number;
}

/**
 * Status konektivitas stream real-time (WebSocket / Network)
 */
export type RealtimeConnectionStatus = 'ONLINE' | 'RECONNECTING' | 'OFFLINE_FALLBACK';

/**
 * Status siklus hidup aplikasi untuk background task processing
 */
export type AppLifecycleState = 'active' | 'background' | 'inactive';

/**
 * Event darurat yang diantrekan saat kondisi koneksi terputus (Graceful Offline Fallback)
 */
export interface OfflineQueuedEvent {
  id: string;
  type: 'PANIC_DISPATCH' | 'LOCATION_PING' | 'MEDICAL_SYNC';
  payload: Record<string, unknown>;
  createdAt: number;
  retryCount: number;
}

/**
 * Akun Cloud Opsional untuk Backup Rekam Medis (Supabase Auth)
 */
export interface CloudAuthUser {
  id: string;
  email: string;
}

/**
 * Ringkasan medis penyelamat nyawa untuk dikirim bersama sinyal SOS
 * (Tidak menyertakan NIK / nomor identitas sensitif demi privasi)
 */
export interface EmergencyMedicalSummary {
  firstName?: string;
  bloodType?: BloodType;
  allergies?: string[];
  chronicDiseases?: string[];
  emergencyNotes?: string;
}

/**
 * Event pembaruan telemetri real-time (ambulans bergerak & ketersediaan bed RS)
 */
export interface RealtimeTelemetryEvent {
  eventId: string;
  channel: 'SUPABASE_REALTIME' | 'WEBSOCKET' | 'SIMULATED_WS' | 'OFFLINE_CACHE';
  timestamp: number;
  ambulances: AmbulanceUnit[];
  hospitals: Hospital[];
  message: string;
}

/**
 * State Zustand Terpadu (Milestone 1 + Milestone 2 + Milestone 3)
 */
export interface AppState {
  // --- Modul Lokasi & Pemetaan (M1) ---
  userLocation: UserLocation | null;
  trackingMode: TrackingMode;
  isTracking: boolean;
  locationError: string | null;
  nearbyAmbulances: AmbulanceUnit[];
  nearestAmbulance: AmbulanceUnit | null;
  nearbyHospitals: Hospital[];
  nearestHospital: Hospital | null;
  isPanicActive: boolean;
  panicTimestamp: number | null;

  // --- Modul Secure Storage & Scoped Storage (M2) ---
  medicalProfile: MedicalProfile | null;
  emergencyContacts: EmergencyContact[];
  medicalDocuments: MedicalDocument[];
  isSecurityUnlocked: boolean;
  isStorageLoading: boolean;

  // --- Modul Real-Time Pipeline & Offline Fallbacks (M3) ---
  connectionStatus: RealtimeConnectionStatus;
  isSimulatedOffline: boolean;
  lastSyncedAt: number | null;
  realtimeFeedLog: string | null;
  offlineQueue: OfflineQueuedEvent[];
  searchQuery: string;
  activeFilter: FacilityFilterType;
  appLifecycleState: AppLifecycleState;

  // --- Modul Tema & UI ---
  themeMode: 'light' | 'dark';
  isSirenActive: boolean;

  // --- Modul Cloud Backup Opsional (Supabase Auth) ---
  cloudUser: CloudAuthUser | null;
  lastCloudBackupAt: number | null;

  // --- Actions M1 ---
  setUserLocation: (location: UserLocation) => void;
  setTrackingMode: (mode: TrackingMode) => void;
  setIsTracking: (isTracking: boolean) => void;
  setLocationError: (error: string | null) => void;
  setNearbyAmbulances: (ambulances: AmbulanceUnit[]) => void;
  setNearbyHospitals: (hospitals: Hospital[]) => void;
  activatePanic: () => void;
  deactivatePanic: () => void;

  // --- Actions M2 ---
  setMedicalProfile: (profile: MedicalProfile | null) => void;
  setEmergencyContacts: (contacts: EmergencyContact[]) => void;
  addEmergencyContact: (contact: EmergencyContact) => void;
  removeEmergencyContact: (id: string) => void;
  setMedicalDocuments: (docs: MedicalDocument[]) => void;
  addMedicalDocument: (doc: MedicalDocument) => void;
  removeMedicalDocument: (id: string) => void;
  setSecurityUnlocked: (unlocked: boolean) => void;
  setStorageLoading: (loading: boolean) => void;

  // --- Actions M3 ---
  setConnectionStatus: (status: RealtimeConnectionStatus) => void;
  setSimulatedOffline: (offline: boolean) => void;
  setLastSyncedAt: (timestamp: number | null) => void;
  setRealtimeFeedLog: (log: string | null) => void;
  setOfflineQueue: (queue: OfflineQueuedEvent[]) => void;
  enqueueOfflineEvent: (event: OfflineQueuedEvent) => void;
  removeOfflineEvent: (id: string) => void;
  clearOfflineQueue: () => void;
  setSearchQuery: (query: string) => void;
  setActiveFilter: (filter: FacilityFilterType) => void;
  setAppLifecycleState: (lifecycle: AppLifecycleState) => void;

  // --- Actions Tema & Sinyal Darurat ---
  toggleThemeMode: () => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
  toggleSiren: () => void;

  // --- Actions Cloud Backup Opsional ---
  setCloudUser: (user: CloudAuthUser | null) => void;
  setLastCloudBackupAt: (timestamp: number | null) => void;
}

// Backward compatibility type alias
export type LocationState = AppState;
