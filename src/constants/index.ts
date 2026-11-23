// ============================================================
// src/constants/index.ts
// Konstanta Global & Theme Palette — Smart Health Emergency Response
// Mendukung Light Mode & Dark Mode Kelas Produksi
// ============================================================

import { Coordinates } from '../types';

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  secondary: string;
  secondaryLight: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  background: string;
  surface: string;
  surfaceCard: string;
  textPrimary: string;
  textSecondary: string;
  textDisabled: string;
  border: string;
  mapOverlay: string;
  panicBackground: string;
  inputBg: string;
  headerBg: string;
}

/** Tema Terang (Light Mode) */
export const LIGHT_THEME: ThemeColors = {
  primary: '#E53935',
  primaryDark: '#B71C1C',
  primaryLight: '#EF9A9A',
  secondary: '#1565C0',
  secondaryLight: '#90CAF9',
  accent: '#FF6F00',
  success: '#2E7D32',
  warning: '#F9A825',
  danger: '#C62828',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceCard: '#FFFFFF',
  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  textDisabled: '#94A3B8',
  border: '#E2E8F0',
  mapOverlay: 'rgba(229, 57, 53, 0.15)',
  panicBackground: 'rgba(229, 57, 53, 0.08)',
  inputBg: '#F1F5F9',
  headerBg: '#FFFFFF',
};

/** Tema Gelap (Dark Mode - Mengurangi silau saat malam/darurat) */
export const DARK_THEME: ThemeColors = {
  primary: '#EF5350',
  primaryDark: '#D32F2F',
  primaryLight: '#FFCDD2',
  secondary: '#42A5F5',
  secondaryLight: '#90CAF9',
  accent: '#FFA726',
  success: '#4CAF50',
  warning: '#FFCA28',
  danger: '#EF5350',
  background: '#0F172A', // Slate dark
  surface: '#1E293B',
  surfaceCard: '#1E293B',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textDisabled: '#64748B',
  border: '#334155',
  mapOverlay: 'rgba(239, 83, 80, 0.25)',
  panicBackground: 'rgba(239, 83, 80, 0.15)',
  inputBg: '#0F172A',
  headerBg: '#1E293B',
};

// Default backwards compatibility
export const COLORS = LIGHT_THEME;

/** Konfigurasi radius geofencing (kilometer) */
export const GEOFENCE_CONFIG = {
  HOSPITAL_ALERT_RADIUS_KM: 5,
  EMERGENCY_ZONE_RADIUS_KM: 2,
  AMBULANCE_SEARCH_RADIUS_KM: 10,
} as const;

/** Konfigurasi peta default */
export const MAP_CONFIG = {
  DEFAULT_DELTA: {
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  },
  EMERGENCY_DELTA: {
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  },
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
