// ============================================================
// src/utils/mockData.ts
// Data Mock Ambulans & Rumah Sakit — Milestone 1
// Simulasi data real-time untuk demo & development
// ============================================================

import { AmbulanceUnit, Hospital, Coordinates } from '../types';
import {
  calculateHaversineDistance,
  estimateArrivalTime,
  isInsideGeofence,
} from './haversine';

/** Radius geofencing default untuk notifikasi rumah sakit terdekat (5 km) */
export const GEOFENCE_RADIUS_KM = 5;

/**
 * Menghasilkan data mock ambulans terdekat berdasarkan lokasi pengguna.
 * Pada implementasi production, digantikan oleh WebSocket/Firebase stream.
 *
 * @param userLocation - Koordinat pengguna saat ini
 * @returns Array AmbulanceUnit yang sudah dihitung distanceKm & ETA
 */
export const getMockAmbulances = (userLocation: Coordinates): AmbulanceUnit[] => {
  const rawAmbulances = [
    {
      id: 'AMB-001',
      plateNumber: 'B 1234 RSP',
      driverName: 'Ahmad Fauzi',
      status: 'AVAILABLE' as const,
      location: {
        latitude: userLocation.latitude + 0.015,
        longitude: userLocation.longitude + 0.012,
      },
      hospitalName: 'RSUD Dr. Soetomo',
      phoneNumber: '(021) 500-119',
    },
    {
      id: 'AMB-002',
      plateNumber: 'B 5678 RSP',
      driverName: 'Budi Santoso',
      status: 'AVAILABLE' as const,
      location: {
        latitude: userLocation.latitude - 0.020,
        longitude: userLocation.longitude + 0.018,
      },
      hospitalName: 'RS Siloam',
      phoneNumber: '(021) 500-911',
    },
    {
      id: 'AMB-003',
      plateNumber: 'B 9012 RSP',
      driverName: 'Siti Rahma',
      status: 'ON_MISSION' as const,
      location: {
        latitude: userLocation.latitude + 0.030,
        longitude: userLocation.longitude - 0.025,
      },
      hospitalName: 'RS Medistra',
      phoneNumber: '(021) 526-6868',
    },
    {
      id: 'AMB-004',
      plateNumber: 'B 3456 RSP',
      driverName: 'Eko Prasetyo',
      status: 'AVAILABLE' as const,
      location: {
        latitude: userLocation.latitude + 0.008,
        longitude: userLocation.longitude - 0.015,
      },
      hospitalName: 'RS Pondok Indah',
      phoneNumber: '(021) 765-7525',
    },
    {
      id: 'AMB-005',
      plateNumber: 'B 7890 RSP',
      driverName: 'Dewi Anggraini',
      status: 'RETURNING' as const,
      location: {
        latitude: userLocation.latitude - 0.040,
        longitude: userLocation.longitude - 0.035,
      },
      hospitalName: 'RS Hermina',
      phoneNumber: '(021) 788-0756',
    },
  ];

  return rawAmbulances.map((amb) => {
    const distanceKm = calculateHaversineDistance(userLocation, amb.location);
    return {
      ...amb,
      distanceKm,
      estimatedArrivalMinutes: estimateArrivalTime(distanceKm),
    };
  }).sort((a, b) => a.distanceKm - b.distanceKm);
};

/**
 * Menghasilkan data mock rumah sakit terdekat berdasarkan lokasi pengguna.
 * Mencakup kalkulasi geofencing untuk notifikasi kedekatan.
 *
 * @param userLocation - Koordinat pengguna saat ini
 * @returns Array Hospital dengan status geofence dan jarak Haversine
 */
export const getMockHospitals = (userLocation: Coordinates): Hospital[] => {
  const rawHospitals = [
    {
      id: 'HOSP-001',
      name: 'RSUD Dr. Soetomo',
      address: 'Jl. Mayjen Prof. Dr. Moestopo 6-8',
      location: {
        latitude: userLocation.latitude + 0.025,
        longitude: userLocation.longitude + 0.020,
      },
      phone: '(031) 501-1448',
      emergencyPhone: '119',
      availableBeds: 42,
      hasICU: true,
      hasTraumaCenter: true,
    },
    {
      id: 'HOSP-002',
      name: 'RS Siloam',
      address: 'Jl. HR Rasuna Said Kav. 62',
      location: {
        latitude: userLocation.latitude - 0.018,
        longitude: userLocation.longitude + 0.030,
      },
      phone: '(021) 2996-9999',
      emergencyPhone: '(021) 2996-9900',
      availableBeds: 15,
      hasICU: true,
      hasTraumaCenter: false,
    },
    {
      id: 'HOSP-003',
      name: 'RS Medistra',
      address: 'Jl. Gatot Subroto Kav. 59',
      location: {
        latitude: userLocation.latitude + 0.045,
        longitude: userLocation.longitude - 0.015,
      },
      phone: '(021) 526-6868',
      emergencyPhone: '(021) 526-6868',
      availableBeds: 8,
      hasICU: true,
      hasTraumaCenter: true,
    },
    {
      id: 'HOSP-004',
      name: 'Puskesmas Setia Budi',
      address: 'Jl. Setia Budi Utara No. 7',
      location: {
        latitude: userLocation.latitude + 0.005,
        longitude: userLocation.longitude + 0.004,
      },
      phone: '(021) 525-8980',
      emergencyPhone: '119',
      availableBeds: 5,
      hasICU: false,
      hasTraumaCenter: false,
    },
  ];

  return rawHospitals.map((hosp) => {
    const distanceKm = calculateHaversineDistance(userLocation, hosp.location);
    return {
      ...hosp,
      distanceKm,
      isInsideGeofence: isInsideGeofence(userLocation, hosp.location, GEOFENCE_RADIUS_KM),
    };
  }).sort((a, b) => a.distanceKm - b.distanceKm);
};

