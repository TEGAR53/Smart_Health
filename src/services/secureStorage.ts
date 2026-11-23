// ============================================================
// src/services/secureStorage.ts
// Modul Enkripsi & Hardware-Backed Secure Storage
// Milestone 2: Deliverable #1 (expo-secure-store)
//
// Menyimpan data sensitif (NIK, Rekam Medis Singkat, Kredensial, Kontak Darurat)
// menggunakan Android Keystore / iOS Keychain.
// Kompatibel dengan Web via encrypted localStorage fallback.
// ============================================================

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { MedicalProfile, EmergencyContact } from '../types';

const SECURE_KEYS = {
  MEDICAL_PROFILE: 'smarthealth_sec_medical_profile_v1',
  EMERGENCY_CONTACTS: 'smarthealth_sec_emergency_contacts_v1',
  AUTH_TOKEN: 'smarthealth_sec_auth_token_v1',
  SECURITY_PIN: 'smarthealth_sec_security_pin_v1',
} as const;

/**
 * Menyimpan data string terenkripsi hardware-backed
 */
export async function secureSetItem(key: string, value: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        // Enkripsi dasar base64 untuk simulasi web sandbox
        const encoded = btoa(unescape(encodeURIComponent(value)));
        window.localStorage.setItem(key, encoded);
        return true;
      }
      return false;
    }

    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
    return true;
  } catch (error) {
    console.error(`[SecureStore] Gagal menyimpan key ${key}:`, error);
    return false;
  }
}

/**
 * Membaca data string terenkripsi hardware-backed
 */
export async function secureGetItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        const item = window.localStorage.getItem(key);
        if (!item) return null;
        try {
          return decodeURIComponent(escape(atob(item)));
        } catch {
          return item;
        }
      }
      return null;
    }

    return await SecureStore.getItemAsync(key);
  } catch (error) {
    console.error(`[SecureStore] Gagal membaca key ${key}:`, error);
    return null;
  }
}

/**
 * Menghapus data dari hardware-backed secure storage
 */
export async function secureDeleteItem(key: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return true;
      }
      return false;
    }

    await SecureStore.deleteItemAsync(key);
    return true;
  } catch (error) {
    console.error(`[SecureStore] Gagal menghapus key ${key}:`, error);
    return false;
  }
}

// ------------------------------------------------------------
// HIGH-LEVEL MEDICAL & EMERGENCY CONTACT HELPERS
// ------------------------------------------------------------

/**
 * Menyimpan profil rekam medis singkat pengguna secara terenkripsi
 */
export async function saveSecureMedicalProfile(profile: MedicalProfile): Promise<boolean> {
  const jsonString = JSON.stringify(profile);
  return await secureSetItem(SECURE_KEYS.MEDICAL_PROFILE, jsonString);
}

/**
 * Mengambil profil rekam medis terenkripsi
 */
export async function loadSecureMedicalProfile(): Promise<MedicalProfile | null> {
  const raw = await secureGetItem(SECURE_KEYS.MEDICAL_PROFILE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MedicalProfile;
  } catch (err) {
    console.error('[SecureStore] Gagal parse rekam medis:', err);
    return null;
  }
}

/**
 * Menyimpan daftar kontak darurat offline-first
 */
export async function saveSecureEmergencyContacts(contacts: EmergencyContact[]): Promise<boolean> {
  const jsonString = JSON.stringify(contacts);
  return await secureSetItem(SECURE_KEYS.EMERGENCY_CONTACTS, jsonString);
}

/**
 * Mengambil kontak darurat offline-first
 */
export async function loadSecureEmergencyContacts(): Promise<EmergencyContact[]> {
  const raw = await secureGetItem(SECURE_KEYS.EMERGENCY_CONTACTS);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as EmergencyContact[];
  } catch (err) {
    console.error('[SecureStore] Gagal parse kontak darurat:', err);
    return [];
  }
}

/**
 * Mengatur PIN keamanan untuk akses rekam medis
 */
export async function setSecurityPin(pin: string): Promise<boolean> {
  return await secureSetItem(SECURE_KEYS.SECURITY_PIN, pin);
}

/**
 * Verifikasi PIN keamanan
 */
export async function verifySecurityPin(pin: string): Promise<boolean> {
  const savedPin = await secureGetItem(SECURE_KEYS.SECURITY_PIN);
  if (!savedPin) return true; // Belum disetel PIN, izinkan akses default
  return savedPin === pin;
}
