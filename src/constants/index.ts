// ============================================================
// src/constants/index.ts
// Konstanta Global — Smart Health Emergency Response
// ============================================================

import { Coordinates } from '../types';

/** Warna tema aplikasi */
export const COLORS = {
  primary: '#E53935',       // Merah darurat
  primaryDark: '#B71C1C',   // Merah gelap
  primaryLight: '#EF9A9A',  // Merah muda
  secondary: '#1565C0',     // Biru medis
  secondaryLight: '#90CAF9',
  accent: '#FF6F00',        // Oranye peringatan
  success: '#2E7D32',       // Hijau tersedia
  warning: '#F9A825',       // Kuning siaga
  danger: '#C62828',        // Merah kritis
  background: '#FAFAFA',
  surface: '#FFFFFF',
  textPrimary: '#212121',
  textSecondary: '#757575',
  textDisabled: '#BDBDBD',
  border: '#E0E0E0',
  mapOverlay: 'rgba(229, 57, 53, 0.15)',
  panicBackground: 'rgba(229, 57, 53, 0.08)',
} as const;

/** Konfigurasi radius geofencing (kilometer) */
export const GEOFENCE_CONFIG = {
  /** Radius notifikasi rumah sakit terdekat */
  HOSPITAL_ALERT_RADIUS_KM: 5,
  /** Radius zona darurat */
  EMERGENCY_ZONE_RADIUS_KM: 2,
  /** Radius pencarian ambulans */
  AMBULANCE_SEARCH_RADIUS_KM: 10,
} as const;

/** Konfigurasi peta default */
export const MAP_CONFIG = {
  /** Delta latitude/longitude untuk tampilan awal (~ 5 km radius) */
  DEFAULT_DELTA: {
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  },
  /** Delta saat mode darurat (lebih zoom) */
  EMERGENCY_DELTA: {
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  },
  /** Koordinat default: Jakarta Pusat */
  DEFAULT_LOCATION: {
    latitude: -6.2088,
    longitude: 106.8456,
  } as Coordinates,
} as const;

/** Nomor darurat nasional */
export const EMERGENCY_NUMBERS = {
  AMBULANCE: '119',
  POLICE: '110',
  FIRE: '113',
  BASARNAS: '115',
  BPBD: '117',
} as const;

/** Pesan UI */
export const MESSAGES = {
  LOCATION_PERMISSION_DENIED:
    'Izin lokasi diperlukan untuk menemukan layanan darurat terdekat. Aktifkan di Pengaturan.',
  LOCATION_UNAVAILABLE:
    'Layanan lokasi tidak tersedia. Pastikan GPS aktif.',
  PANIC_ACTIVATED:
    '🚨 PANIC MODE AKTIF — Menghubungi layanan darurat terdekat...',
  PANIC_DEACTIVATED: 'Mode darurat dinonaktifkan.',
  AMBULANCE_NOTIFIED: 'Ambulans telah diberitahu dan sedang menuju lokasi Anda.',
  NO_AMBULANCE_NEARBY: 'Tidak ada ambulans tersedia dalam radius 10 km.',
  GEOFENCE_ALERT: 'Anda mendekati rumah sakit.',
} as const;

