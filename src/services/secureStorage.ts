import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { MedicalProfile, EmergencyContact } from '../types';

const SECURE_KEYS = {
  MEDICAL_PROFILE: 'smarthealth_sec_medical_profile_v1',
  EMERGENCY_CONTACTS: 'smarthealth_sec_emergency_contacts_v1',
  AUTH_TOKEN: 'smarthealth_sec_auth_token_v1',
  SECURITY_PIN: 'smarthealth_sec_security_pin_v1',
} as const;

export async function secureSetItem(key: string, value: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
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

export async function saveSecureMedicalProfile(profile: MedicalProfile): Promise<boolean> {
  const jsonString = JSON.stringify(profile);
  return await secureSetItem(SECURE_KEYS.MEDICAL_PROFILE, jsonString);
}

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

export async function saveSecureEmergencyContacts(contacts: EmergencyContact[]): Promise<boolean> {
  const jsonString = JSON.stringify(contacts);
  return await secureSetItem(SECURE_KEYS.EMERGENCY_CONTACTS, jsonString);
}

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

export async function setSecurityPin(pin: string): Promise<boolean> {
  return await secureSetItem(SECURE_KEYS.SECURITY_PIN, pin);
}

export async function verifySecurityPin(pin: string): Promise<boolean> {
  const savedPin = await secureGetItem(SECURE_KEYS.SECURITY_PIN);
  if (!savedPin) return true;
  return savedPin === pin;
}
