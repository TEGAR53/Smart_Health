// ============================================================
// src/services/supabaseClient.ts
// Klien Supabase & Integrasi Real-Time Database Se-Indonesia
//
// Menangani:
// - Pembacaan tabel public.hospitals & public.ambulances dari Supabase
// - Subscription Supabase Realtime (postgres_changes)
// - Pengiriman sinyal SOS Panic ke tabel public.sos_dispatches
// - Graceful fallback bila offline atau schema SQL belum dijalankan
// ============================================================

import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  AmbulanceStatus,
  AmbulanceUnit,
  Coordinates,
  Hospital,
  OfflineQueuedEvent,
} from '../types';
import { GEOFENCE_CONFIG } from '../constants';
import {
  calculateHaversineDistance,
  estimateArrivalTime,
  isInsideGeofence,
} from '../utils/haversine';

interface SupabaseHospitalRow {
  id: string;
  name: string;
  short_name?: string | null;
  address: string;
  city?: string | null;
  province?: string | null;
  latitude: number;
  longitude: number;
  phone?: string | null;
  emergency_phone?: string | null;
  available_beds?: number | null;
  has_icu?: boolean | null;
  has_trauma_center?: boolean | null;
}

interface SupabaseAmbulanceRow {
  id: string;
  plate_number: string;
  driver_name: string;
  status: AmbulanceStatus;
  latitude: number;
  longitude: number;
  hospital_name: string;
  phone_number?: string | null;
}

let supabaseInstance: SupabaseClient | null = null;
let supabaseUrlCache = '';
let supabaseKeyCache = '';

function getSupabaseConfig(): { url: string; key: string } {
  const url =
    process.env.EXPO_PUBLIC_SUPABASE_URL ??
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    '';
  const key =
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    '';
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseConfig();
  return Boolean(url && key);
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;

  if (!supabaseInstance || supabaseUrlCache !== url || supabaseKeyCache !== key) {
    supabaseUrlCache = url;
    supabaseKeyCache = key;
    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  return supabaseInstance;
}

/**
 * Mengambil seluruh data rumah sakit Indonesia dari Supabase PostgreSQL
 * dan menghitung jarak Haversine + status geofence terhadap posisi pengguna.
 */
export async function fetchHospitalsFromSupabase(
  userLocation: Coordinates
): Promise<Hospital[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('hospitals')
      .select(
        'id, name, short_name, address, city, province, latitude, longitude, phone, emergency_phone, available_beds, has_icu, has_trauma_center'
      );

    if (error || !Array.isArray(data)) {
      return [];
    }

    return (data as SupabaseHospitalRow[])
      .map((row) => {
        const coord: Coordinates = {
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
        };
        const distanceKm = calculateHaversineDistance(userLocation, coord);
        return {
          id: row.id,
          name: row.name,
          shortName: row.short_name ?? undefined,
          address: row.address,
          city: row.city ?? 'Indonesia',
          province: row.province ?? 'Indonesia',
          location: coord,
          phone: row.phone ?? '119',
          emergencyPhone: row.emergency_phone ?? '119',
          distanceKm,
          isInsideGeofence: isInsideGeofence(
            userLocation,
            coord,
            GEOFENCE_CONFIG.HOSPITAL_ALERT_RADIUS_KM
          ),
          availableBeds: Number(row.available_beds ?? 12),
          hasICU: Boolean(row.has_icu),
          hasTraumaCenter: Boolean(row.has_trauma_center),
          source: 'SUPABASE' as const,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  } catch {
    return [];
  }
}

/**
 * Mengambil unit ambulans aktif dari Supabase PostgreSQL
 */
export async function fetchAmbulancesFromSupabase(
  userLocation: Coordinates
): Promise<AmbulanceUnit[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('ambulances')
      .select(
        'id, plate_number, driver_name, status, latitude, longitude, hospital_name, phone_number'
      );

    if (error || !Array.isArray(data)) {
      return [];
    }

    return (data as SupabaseAmbulanceRow[])
      .map((row) => {
        const coord: Coordinates = {
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
        };
        const distanceKm = calculateHaversineDistance(userLocation, coord);
        return {
          id: row.id,
          plateNumber: row.plate_number,
          driverName: row.driver_name,
          status: row.status,
          location: coord,
          distanceKm,
          estimatedArrivalMinutes: estimateArrivalTime(distanceKm),
          hospitalName: row.hospital_name,
          phoneNumber: row.phone_number ?? '119',
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  } catch {
    return [];
  }
}

/**
 * Mengirim sinyal SOS darurat (atau flush event offline queue) ke tabel sos_dispatches Supabase
 */
export async function submitSosDispatchToSupabase(
  eventId: string,
  eventType: OfflineQueuedEvent['type'],
  payload: Record<string, unknown>
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const loc = payload.location as Coordinates | null | undefined;
    const { error } = await client.from('sos_dispatches').insert({
      id: eventId,
      event_type: eventType,
      latitude: loc?.latitude ?? null,
      longitude: loc?.longitude ?? null,
      nearest_hospital_id:
        typeof payload.nearestHospitalId === 'string'
          ? payload.nearestHospitalId
          : null,
      nearest_ambulance_id:
        typeof payload.nearestAmbulanceId === 'string'
          ? payload.nearestAmbulanceId
          : null,
      payload,
      status: 'ACTIVE',
    });

    return !error;
  } catch {
    return false;
  }
}

/**
 * Berlangganan pembaruan Supabase Realtime pada tabel hospitals dan ambulances.
 */
export function subscribeSupabaseRealtime(
  onDatabaseChange: (table: 'hospitals' | 'ambulances') => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const channel: RealtimeChannel = client
    .channel('smarthealth-realtime-radar')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'hospitals' },
      () => onDatabaseChange('hospitals')
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ambulances' },
      () => onDatabaseChange('ambulances')
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
