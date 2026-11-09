// ============================================================
// src/utils/haversine.ts
// Kalkulasi Jarak Haversine — Smart Health Emergency Response
// Milestone 1: Komputasi Spasial
//
// Formulasi Haversine menghitung jarak lurus antara dua titik
// koordinat di permukaan bola bumi dengan akurasi tinggi.
// Rumus: a = sin²(Δlat/2) + cos(lat1)·cos(lat2)·sin²(Δlon/2)
//        c = 2·atan2(√a, √(1−a))
//        d = R·c   (R = 6371 km)
// ============================================================

import { Coordinates } from '../types';

/** Jari-jari bumi dalam kilometer */
const EARTH_RADIUS_KM = 6371;

/**
 * Mengkonversi derajat ke radian
 */
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/**
 * Menghitung jarak antara dua koordinat menggunakan Formulasi Haversine.
 *
 * @param origin - Koordinat titik asal (latitude, longitude)
 * @param destination - Koordinat titik tujuan (latitude, longitude)
 * @returns Jarak dalam kilometer (km)
 *
 * @example
 * const dist = calculateHaversineDistance(
 *   { latitude: -6.2088, longitude: 106.8456 }, // Jakarta
 *   { latitude: -6.9175, longitude: 107.6191 }  // Bandung
 * );
 * // → ~120 km
 */
export const calculateHaversineDistance = (
  origin: Coordinates,
  destination: Coordinates
): number => {
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);
  const deltaLat = toRadians(destination.latitude - origin.latitude);
  const deltaLon = toRadians(destination.longitude - origin.longitude);

  // Haversine formula
  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
};

/**
 * Menghitung estimasi waktu tiba (menit) berdasarkan jarak.
 * Menggunakan kecepatan rata-rata ambulans kota: 40 km/jam.
 *
 * @param distanceKm - Jarak dalam kilometer
 * @param avgSpeedKmh - Kecepatan rata-rata (default: 40 km/jam untuk ambulans kota)
 * @returns Estimasi waktu tiba dalam menit
 */
export const estimateArrivalTime = (
  distanceKm: number,
  avgSpeedKmh: number = 40
): number => {
  const hours = distanceKm / avgSpeedKmh;
  return Math.round(hours * 60);
};

/**
 * Menentukan apakah sebuah titik berada di dalam radius geofencing
 * suatu fasilitas kesehatan.
 *
 * @param userLocation - Koordinat pengguna
 * @param centerLocation - Koordinat pusat geofence (rumah sakit)
 * @param radiusKm - Radius geofencing dalam kilometer
 * @returns true jika pengguna berada di dalam zona geofence
 */
export const isInsideGeofence = (
  userLocation: Coordinates,
  centerLocation: Coordinates,
  radiusKm: number
): boolean => {
  const distance = calculateHaversineDistance(userLocation, centerLocation);
  return distance <= radiusKm;
};

/**
 * Menghitung bearing (arah kompas) dari origin ke destination.
 * Berguna untuk menentukan arah panah navigasi.
 *
 * @param origin - Koordinat asal
 * @param destination - Koordinat tujuan
 * @returns Bearing dalam derajat (0–360), 0 = Utara, 90 = Timur
 */
export const calculateBearing = (
  origin: Coordinates,
  destination: Coordinates
): number => {
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);
  const deltaLon = toRadians(destination.longitude - origin.longitude);

  const y = Math.sin(deltaLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);

  const bearingRad = Math.atan2(y, x);
  const bearingDeg = (bearingRad * 180) / Math.PI;

  // Normalisasi ke 0–360
  return (bearingDeg + 360) % 360;
};

/**
 * Mengurutkan array objek berdasarkan jarak Haversine dari userLocation.
 * Memanfaatkan generic type untuk fleksibilitas.
 *
 * @param userLocation - Lokasi pengguna sebagai titik referensi
 * @param items - Array of items yang memiliki properti location: Coordinates
 * @returns Array diurutkan dari jarak terdekat ke terjauh
 */
export const sortByDistance = <T extends { location: Coordinates }>(
  userLocation: Coordinates,
  items: T[]
): (T & { distanceKm: number })[] => {
  return items
    .map((item) => ({
      ...item,
      distanceKm: calculateHaversineDistance(userLocation, item.location),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
};

/**
 * Memformat jarak untuk tampilan UI yang ramah pengguna.
 * - < 1 km: tampilkan dalam meter (e.g., "350 m")
 * - ≥ 1 km: tampilkan dalam km dengan 1 desimal (e.g., "2.4 km")
 *
 * @param distanceKm - Jarak dalam kilometer
 * @returns String format jarak
 */
export const formatDistance = (distanceKm: number): string => {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
};

