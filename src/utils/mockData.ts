import { AmbulanceUnit, Coordinates, Hospital } from '../types';
import {
  calculateHaversineDistance,
  estimateArrivalTime,
  isInsideGeofence,
} from './haversine';
import { INDONESIA_HOSPITALS_DIRECTORY } from './indonesiaHospitalsData';

export const GEOFENCE_RADIUS_KM = 5;

export const getMockHospitals = (
  userLocation: Coordinates,
  liveOsmHospitals: Hospital[] = []
): Hospital[] => {
  const curatedHospitals: Hospital[] = INDONESIA_HOSPITALS_DIRECTORY.map((item) => {
    const distanceKm = calculateHaversineDistance(userLocation, item.location);
    return {
      ...item,
      distanceKm,
      isInsideGeofence: isInsideGeofence(
        userLocation,
        item.location,
        GEOFENCE_RADIUS_KM
      ),
      source: 'CURATED' as const,
    };
  });

  const merged: Hospital[] = [...curatedHospitals];
  for (const osmHosp of liveOsmHospitals) {
    const isDuplicate = curatedHospitals.some((curated) => {
      const distBetween = calculateHaversineDistance(
        curated.location,
        osmHosp.location
      );
      const sameName =
        curated.name.toLowerCase().includes(osmHosp.name.toLowerCase()) ||
        osmHosp.name.toLowerCase().includes((curated.shortName || '').toLowerCase());
      return distBetween < 0.35 || (sameName && distBetween < 2.0);
    });

    if (!isDuplicate) {
      const distanceKm = calculateHaversineDistance(
        userLocation,
        osmHosp.location
      );
      merged.push({
        ...osmHosp,
        distanceKm,
        isInsideGeofence: isInsideGeofence(
          userLocation,
          osmHosp.location,
          GEOFENCE_RADIUS_KM
        ),
      });
    }
  }

  return merged.sort((a, b) => a.distanceKm - b.distanceKm);
};

export const getMockAmbulances = (
  userLocation: Coordinates,
  liveOsmHospitals: Hospital[] = []
): AmbulanceUnit[] => {
  const nearestHospitals = getMockHospitals(userLocation, liveOsmHospitals).slice(0, 5);

  const ambulanceTemplates = [
    {
      id: 'AMB-001',
      plateNumber: 'N 1190 UMM',
      driverName: 'Ahmad Fauzi',
      status: 'AVAILABLE' as const,
      latOffset: 0.004,
      lngOffset: 0.003,
    },
    {
      id: 'AMB-002',
      plateNumber: 'N 5678 RSS',
      driverName: 'Budi Santoso',
      status: 'AVAILABLE' as const,
      latOffset: -0.006,
      lngOffset: 0.005,
    },
    {
      id: 'AMB-003',
      plateNumber: 'N 9012 RSU',
      driverName: 'Siti Rahma',
      status: 'ON_MISSION' as const,
      latOffset: 0.009,
      lngOffset: -0.007,
    },
    {
      id: 'AMB-004',
      plateNumber: 'B 3456 RSP',
      driverName: 'Eko Prasetyo',
      status: 'AVAILABLE' as const,
      latOffset: -0.005,
      lngOffset: -0.008,
    },
    {
      id: 'AMB-005',
      plateNumber: 'B 7890 RSH',
      driverName: 'Dewi Anggraini',
      status: 'RETURNING' as const,
      latOffset: 0.012,
      lngOffset: 0.010,
    },
  ];

  return ambulanceTemplates
    .map((tpl, idx) => {
      const baseHosp = nearestHospitals[idx % nearestHospitals.length];
      const ambLocation: Coordinates = baseHosp
        ? {
            latitude: baseHosp.location.latitude + tpl.latOffset * 0.35,
            longitude: baseHosp.location.longitude + tpl.lngOffset * 0.35,
          }
        : {
            latitude: userLocation.latitude + tpl.latOffset,
            longitude: userLocation.longitude + tpl.lngOffset,
          };

      const distanceKm = calculateHaversineDistance(userLocation, ambLocation);
      return {
        id: tpl.id,
        plateNumber: tpl.plateNumber,
        driverName: tpl.driverName,
        status: tpl.status,
        location: ambLocation,
        distanceKm,
        estimatedArrivalMinutes: estimateArrivalTime(distanceKm),
        hospitalName: baseHosp ? baseHosp.shortName || baseHosp.name : 'RS Siaga Darurat',
        phoneNumber: baseHosp ? baseHosp.emergencyPhone : '119',
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
};
