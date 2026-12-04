// ============================================================
// src/services/supabaseClient.ts
// Klien Supabase & Integrasi Real-Time Database Se-Indonesia
//
// Menangani:
// - Pembacaan tabel public.hospitals & public.ambulances dari Supabase
// - Subscription Supabase Realtime (postgres_changes)
// - Pengiriman sinyal SOS Panic (disertai ringkasan medis aman TANPA NIK)
// - Login/Register Opsional (Supabase Auth) & Cloud Backup/Restore (RLS)
// ============================================================

import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  AmbulanceStatus,
  AmbulanceUnit,
  BloodType,
  CloudAuthUser,
  Coordinates,
  EmergencyContact,
  EmergencyMedicalSummary,
  Hospital,
  MedicalProfile,
  OfflineQueuedEvent,
} from '../types';
import { GEOFENCE_CONFIG } from '../constants';
import {
  calculateHaversineDistance,
  estimateArrivalTime,
  isInsideGeofence,
} from '../utils/haversine';
import { secureDeleteItem, secureGetItem, secureSetItem } from './secureStorage';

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

interface SupabaseMedicalProfileRow {
  user_id: string;
  nik?: string | null;
  full_name: string;
  birth_date?: string | null;
  blood_type: BloodType;
  allergies?: string[] | null;
  chronic_diseases?: string[] | null;
  current_medications?: string[] | null;
  emergency_notes?: string | null;
  bpjs_number?: string | null;
  updated_at?: string | null;
}

interface SupabaseContactRow {
  id: string;
  user_id: string;
  name: string;
  relation: string;
  phone_number: string;
  is_primary: boolean;
}

let supabaseInstance: SupabaseClient | null = null;
let supabaseUrlCache = '';
let supabaseKeyCache = '';

const supabaseAuthStorage = {
  getItem: (key: string) => secureGetItem(key),
  setItem: async (key: string, value: string) => {
    await secureSetItem(key, value);
  },
  removeItem: async (key: string) => {
    await secureDeleteItem(key);
  },
};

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
        storage: supabaseAuthStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }

  return supabaseInstance;
}

/**
 * Membangun ringkasan medis darurat untuk SOS Dispatch
 * (Mengirimkan golongan darah, alergi, dan riwayat penyakit SAJA — TANPA NIK demi privasi warga).
 */
export function buildSafeSosMedicalSummary(
  profile: MedicalProfile | null
): EmergencyMedicalSummary | null {
  if (!profile) return null;

  const firstName = profile.fullName.trim().split(/\s+/)[0] || undefined;
  return {
    firstName,
    bloodType: profile.bloodType,
    allergies: profile.allergies,
    chronicDiseases: profile.chronicDiseases,
    emergencyNotes: profile.emergencyNotes || undefined,
  };
}

/**
 * Mengambil seluruh data rumah sakit Indonesia dari Supabase PostgreSQL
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
 * Mengirim sinyal SOS darurat (termasuk ringkasan medis aman tanpa NIK) ke Supabase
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

// ------------------------------------------------------------
// SUPABASE AUTH & RLS CLOUD BACKUP (OPSIONAL UNTUK WARGA)
// ------------------------------------------------------------

export async function signUpWithSupabase(
  email: string,
  password: string
): Promise<{
  user: CloudAuthUser | null;
  needsEmailConfirmation: boolean;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      user: null,
      needsEmailConfirmation: false,
      error: 'Konfigurasi Supabase belum tersedia.',
    };
  }

  try {
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
    });

    if (error) {
      return { user: null, needsEmailConfirmation: false, error: error.message };
    }

    const user = data.user
      ? { id: data.user.id, email: data.user.email ?? email.trim() }
      : null;
    const needsEmailConfirmation = Boolean(data.user && !data.session);

    return {
      user: data.session ? user : null,
      needsEmailConfirmation,
    };
  } catch (err) {
    return {
      user: null,
      needsEmailConfirmation: false,
      error: String(err),
    };
  }
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{ user: CloudAuthUser | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, error: 'Konfigurasi Supabase belum tersedia.' };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      return { user: null, error: error.message };
    }

    if (!data.user) {
      return { user: null, error: 'Akun tidak ditemukan.' };
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email ?? email.trim(),
      },
    };
  } catch (err) {
    return { user: null, error: String(err) };
  }
}

export async function signOutFromSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Abaikan error saat sign out offline
  }
}

export async function getCurrentSupabaseUser(): Promise<CloudAuthUser | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data } = await client.auth.getUser();
    if (!data?.user) return null;
    return {
      id: data.user.id,
      email: data.user.email ?? 'Pengguna Terdaftar',
    };
  } catch {
    return null;
  }
}

/**
 * Backup Rekam Medis & Kontak Darurat ke tabel terlindung RLS Supabase
 */
export async function backupMedicalDataToSupabase(
  userId: string,
  profile: MedicalProfile | null,
  contacts: EmergencyContact[]
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Supabase belum terkonfigurasi.' };
  }

  try {
    if (profile) {
      const { error: profileError } = await client
        .from('medical_profiles')
        .upsert(
          {
            user_id: userId,
            nik: profile.nik,
            full_name: profile.fullName,
            birth_date: profile.birthDate,
            blood_type: profile.bloodType,
            allergies: profile.allergies,
            chronic_diseases: profile.chronicDiseases,
            current_medications: profile.currentMedications,
            emergency_notes: profile.emergencyNotes,
            bpjs_number: profile.bpjsNumber ?? '',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );

      if (profileError) {
        return { success: false, error: profileError.message };
      }
    }

    // Sinkronkan kontak darurat user
    const { error: deleteErr } = await client
      .from('emergency_contacts')
      .delete()
      .eq('user_id', userId);

    if (deleteErr) {
      return { success: false, error: deleteErr.message };
    }

    if (contacts.length > 0) {
      const rows = contacts.map((c) => ({
        id: c.id,
        user_id: userId,
        name: c.name,
        relation: c.relation,
        phone_number: c.phoneNumber,
        is_primary: c.isPrimary,
      }));

      const { error: insertErr } = await client
        .from('emergency_contacts')
        .insert(rows);

      if (insertErr) {
        return { success: false, error: insertErr.message };
      }
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

/**
 * Memulihkan (Restore) Rekam Medis & Kontak Darurat dari Supabase ke perangkat
 */
export async function restoreMedicalDataFromSupabase(
  userId: string
): Promise<{
  profile: MedicalProfile | null;
  contacts: EmergencyContact[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { profile: null, contacts: [], error: 'Supabase belum terkonfigurasi.' };
  }

  try {
    const [profileRes, contactsRes] = await Promise.all([
      client
        .from('medical_profiles')
        .select(
          'user_id, nik, full_name, birth_date, blood_type, allergies, chronic_diseases, current_medications, emergency_notes, bpjs_number, updated_at'
        )
        .eq('user_id', userId)
        .maybeSingle(),
      client
        .from('emergency_contacts')
        .select('id, user_id, name, relation, phone_number, is_primary')
        .eq('user_id', userId),
    ]);

    if (profileRes.error) {
      return { profile: null, contacts: [], error: profileRes.error.message };
    }
    if (contactsRes.error) {
      return { profile: null, contacts: [], error: contactsRes.error.message };
    }

    const pRow = profileRes.data as SupabaseMedicalProfileRow | null;
    const profile: MedicalProfile | null = pRow
      ? {
          nik: pRow.nik ?? '',
          fullName: pRow.full_name,
          birthDate: pRow.birth_date ?? '1995-05-12',
          bloodType: pRow.blood_type,
          allergies: Array.isArray(pRow.allergies) ? pRow.allergies : [],
          chronicDiseases: Array.isArray(pRow.chronic_diseases)
            ? pRow.chronic_diseases
            : [],
          currentMedications: Array.isArray(pRow.current_medications)
            ? pRow.current_medications
            : [],
          emergencyNotes: pRow.emergency_notes ?? '',
          bpjsNumber: pRow.bpjs_number ?? undefined,
          updatedAt: pRow.updated_at ? Date.parse(pRow.updated_at) : Date.now(),
        }
      : null;

    const cRows = (contactsRes.data ?? []) as SupabaseContactRow[];
    const contacts: EmergencyContact[] = cRows.map((row) => ({
      id: row.id,
      name: row.name,
      relation: row.relation,
      phoneNumber: row.phone_number,
      isPrimary: Boolean(row.is_primary),
    }));

    return { profile, contacts };
  } catch (err) {
    return { profile: null, contacts: [], error: String(err) };
  }
}
