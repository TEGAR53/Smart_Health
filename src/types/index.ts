export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface UserLocation extends Coordinates {
  accuracy: number | null;
  altitude: number | null;
  altitudeAccuracy: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

export type TrackingMode = 'NORMAL' | 'EMERGENCY' | 'IDLE';

export const TRACKING_DISTANCE_INTERVAL: Record<TrackingMode, number> = {
  NORMAL: 10,
  EMERGENCY: 1,
  IDLE: 50,
} as const;

export const TRACKING_TIME_INTERVAL: Record<TrackingMode, number> = {
  NORMAL: 5000,
  EMERGENCY: 1000,
  IDLE: 30000,
} as const;

export type AmbulanceStatus = 'AVAILABLE' | 'ON_MISSION' | 'RETURNING' | 'OFFLINE';

export interface AmbulanceUnit {
  id: string;
  plateNumber: string;
  driverName: string;
  status: AmbulanceStatus;
  location: Coordinates;
  distanceKm: number;
  estimatedArrivalMinutes: number;
  hospitalName: string;
  phoneNumber: string;
}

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
  distanceKm: number;
  isInsideGeofence: boolean;
  availableBeds: number;
  hasICU: boolean;
  hasTraumaCenter: boolean;
  source?: 'CURATED' | 'OSM_LIVE' | 'SUPABASE';
}

export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'TIDAK_TAHU';

export interface MedicalProfile {
  nik: string;
  fullName: string;
  birthDate: string;
  bloodType: BloodType;
  allergies: string[];
  chronicDiseases: string[];
  currentMedications: string[];
  emergencyNotes: string;
  bpjsNumber?: string;
  updatedAt: number;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phoneNumber: string;
  isPrimary: boolean;
}

export interface MedicalDocument {
  id: string;
  fileName: string;
  fileUri: string;
  fileSize: number;
  mimeType: string;
  category: 'KTP' | 'BPJS' | 'HASIL_LAB' | 'RESEP' | 'SURAT_RUJUKAN' | 'LAINNYA';
  uploadedAt: number;
  notes?: string;
}

export type PermissionCategory = 'location' | 'camera' | 'mediaLibrary';

export interface PermissionStatusDetail {
  granted: boolean;
  canAskAgain: boolean;
  status: 'granted' | 'denied' | 'undetermined';
}

export type FacilityFilterType =
  | 'ALL'
  | 'AVAILABLE_AMBULANCE'
  | 'ICU_ONLY'
  | 'TRAUMA_ONLY'
  | 'GEOFENCE_ONLY';

export interface SearchQueryPayload {
  query: string;
  filter: FacilityFilterType;
}

export interface FacilitySearchResult {
  query: string;
  filter: FacilityFilterType;
  ambulances: AmbulanceUnit[];
  hospitals: Hospital[];
  totalMatches: number;
  source: 'REALTIME_STREAM' | 'OFFLINE_CACHE';
  processedAt: number;
}

export type RealtimeConnectionStatus = 'ONLINE' | 'RECONNECTING' | 'OFFLINE_FALLBACK';

export type AppLifecycleState = 'active' | 'background' | 'inactive';

export interface OfflineQueuedEvent {
  id: string;
  type: 'PANIC_DISPATCH' | 'LOCATION_PING' | 'MEDICAL_SYNC';
  payload: Record<string, unknown>;
  createdAt: number;
  retryCount: number;
}

export interface CloudAuthUser {
  id: string;
  email: string;
}

export interface EmergencyMedicalSummary {
  firstName?: string;
  bloodType?: BloodType;
  allergies?: string[];
  chronicDiseases?: string[];
  emergencyNotes?: string;
}

export interface RealtimeTelemetryEvent {
  eventId: string;
  channel: 'SUPABASE_REALTIME' | 'WEBSOCKET' | 'SIMULATED_WS' | 'OFFLINE_CACHE';
  timestamp: number;
  ambulances: AmbulanceUnit[];
  hospitals: Hospital[];
  message: string;
}

export interface AppState {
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

  medicalProfile: MedicalProfile | null;
  emergencyContacts: EmergencyContact[];
  medicalDocuments: MedicalDocument[];
  isSecurityUnlocked: boolean;
  isStorageLoading: boolean;

  connectionStatus: RealtimeConnectionStatus;
  isSimulatedOffline: boolean;
  lastSyncedAt: number | null;
  realtimeFeedLog: string | null;
  offlineQueue: OfflineQueuedEvent[];
  searchQuery: string;
  activeFilter: FacilityFilterType;
  appLifecycleState: AppLifecycleState;

  themeMode: 'light' | 'dark';
  isSirenActive: boolean;

  cloudUser: CloudAuthUser | null;
  lastCloudBackupAt: number | null;

  setUserLocation: (location: UserLocation) => void;
  setTrackingMode: (mode: TrackingMode) => void;
  setIsTracking: (isTracking: boolean) => void;
  setLocationError: (error: string | null) => void;
  setNearbyAmbulances: (ambulances: AmbulanceUnit[]) => void;
  setNearbyHospitals: (hospitals: Hospital[]) => void;
  activatePanic: () => void;
  deactivatePanic: () => void;

  setMedicalProfile: (profile: MedicalProfile | null) => void;
  setEmergencyContacts: (contacts: EmergencyContact[]) => void;
  addEmergencyContact: (contact: EmergencyContact) => void;
  removeEmergencyContact: (id: string) => void;
  setMedicalDocuments: (docs: MedicalDocument[]) => void;
  addMedicalDocument: (doc: MedicalDocument) => void;
  removeMedicalDocument: (id: string) => void;
  setSecurityUnlocked: (unlocked: boolean) => void;
  setStorageLoading: (loading: boolean) => void;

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

  toggleThemeMode: () => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
  toggleSiren: () => void;

  setCloudUser: (user: CloudAuthUser | null) => void;
  setLastCloudBackupAt: (timestamp: number | null) => void;
}

export type LocationState = AppState;
