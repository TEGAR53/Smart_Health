// ============================================================
// src/services/permissionManager.ts
// Just-In-Time Runtime Permission Flow
// Milestone 2: Deliverable #3 (Kamera / Lokasi / Storage)
//
// Menerapkan prinsip privasi & kepatuhan:
// Izin tidak diminta saat startup aplikasi, melainkan hanya tepat saat fitur
// yang membutuhkan izin tersebut akan digunakan (Just-In-Time).
// ============================================================

import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';
import { PermissionCategory, PermissionStatusDetail } from '../types';

export interface PermissionPromptOptions {
  title: string;
  rationale: string;
  featureName: string;
}

const PERMISSION_CONFIG: Record<PermissionCategory, PermissionPromptOptions> = {
  location: {
    title: 'Akses Lokasi Diperlukan',
    rationale: 'Smart Health memerlukan izin GPS agar dapat menemukan ambulans dan rumah sakit terdekat secara real-time saat keadaan darurat.',
    featureName: 'Pelacakan Darurat & Peta',
  },
  camera: {
    title: 'Akses Kamera Diperlukan',
    rationale: 'Kamera digunakan untuk memindai KTP, kartu BPJS, atau memotret berkas resep medis ke dalam brankas berkas aman.',
    featureName: 'Pemindaian Dokumen Medis',
  },
  mediaLibrary: {
    title: 'Akses Galeri Berkas Diperlukan',
    rationale: 'Galeri foto digunakan untuk memilih foto kartu identitas atau hasil lab medis yang akan dienkripsi di sandbox Scoped Storage.',
    featureName: 'Unggah Berkas Medis',
  },
};

/**
 * Memeriksa status izin saat ini tanpa memicu dialog sistem
 */
export async function checkPermissionStatus(category: PermissionCategory): Promise<PermissionStatusDetail> {
  if (Platform.OS === 'web') {
    return { granted: true, canAskAgain: true, status: 'granted' };
  }

  try {
    switch (category) {
      case 'location': {
        const res = await Location.getForegroundPermissionsAsync();
        return {
          granted: res.granted,
          canAskAgain: res.canAskAgain,
          status: res.status,
        };
      }
      case 'camera': {
        const res = await ImagePicker.getCameraPermissionsAsync();
        return {
          granted: res.granted,
          canAskAgain: res.canAskAgain,
          status: res.status,
        };
      }
      case 'mediaLibrary': {
        const res = await ImagePicker.getMediaLibraryPermissionsAsync();
        return {
          granted: res.granted,
          canAskAgain: res.canAskAgain,
          status: res.status,
        };
      }
    }
  } catch (error) {
    console.error(`[Permissions] Gagal cek status ${category}:`, error);
    return { granted: false, canAskAgain: true, status: 'denied' };
  }
}

/**
 * Meminta izin runtime berbasis Just-In-Time (JIT) dengan penjelasan konteks pengguna
 */
export async function requestJustInTimePermission(category: PermissionCategory): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const current = await checkPermissionStatus(category);
  if (current.granted) return true;

  const config = PERMISSION_CONFIG[category];

  // Jika izin ditolak permanen (canAskAgain = false)
  if (!current.canAskAgain && current.status === 'denied') {
    Alert.alert(
      config.title,
      `${config.rationale}\n\nIzin ini sebelumnya dinonaktifkan. Silakan aktifkan melalui Pengaturan sistem HP Anda.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Buka Pengaturan',
          onPress: () => {
            Linking.openSettings();
          },
        },
      ]
    );
    return false;
  }

  try {
    switch (category) {
      case 'location': {
        const req = await Location.requestForegroundPermissionsAsync();
        return req.granted;
      }
      case 'camera': {
        const req = await ImagePicker.requestCameraPermissionsAsync();
        return req.granted;
      }
      case 'mediaLibrary': {
        const req = await ImagePicker.requestMediaLibraryPermissionsAsync();
        return req.granted;
      }
    }
  } catch (error) {
    console.error(`[Permissions] Gagal meminta izin ${category}:`, error);
    return false;
  }
}
