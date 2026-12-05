import { Coordinates } from '../types';

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export const calculateHaversineDistance = (
  origin: Coordinates,
  destination: Coordinates
): number => {
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);
  const deltaLat = toRadians(destination.latitude - origin.latitude);
  const deltaLon = toRadians(destination.longitude - origin.longitude);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
};

export const estimateArrivalTime = (
  distanceKm: number,
  avgSpeedKmh: number = 40
): number => {
  const hours = distanceKm / avgSpeedKmh;
  return Math.round(hours * 60);
};

export const isInsideGeofence = (
  userLocation: Coordinates,
  centerLocation: Coordinates,
  radiusKm: number
): boolean => {
  const distance = calculateHaversineDistance(userLocation, centerLocation);
  return distance <= radiusKm;
};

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

  return (bearingDeg + 360) % 360;
};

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

export const formatDistance = (distanceKm: number): string => {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
};

