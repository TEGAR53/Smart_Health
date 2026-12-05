import { useEffect, useCallback, useRef } from 'react';
import * as Location from 'expo-location';
import {
  TrackingMode,
  UserLocation,
  TRACKING_DISTANCE_INTERVAL,
  TRACKING_TIME_INTERVAL,
} from '../types';
import {
  useLocationStore,
  selectTrackingMode,
  selectIsPanicActive,
} from '../store/locationStore';
import { getMockAmbulances, getMockHospitals } from '../utils/mockData';

const useLocationTracking = () => {
  const setUserLocation = useLocationStore((s) => s.setUserLocation);
  const setIsTracking = useLocationStore((s) => s.setIsTracking);
  const setLocationError = useLocationStore((s) => s.setLocationError);
  const setNearbyAmbulances = useLocationStore((s) => s.setNearbyAmbulances);
  const setNearbyHospitals = useLocationStore((s) => s.setNearbyHospitals);
  const trackingMode = useLocationStore(selectTrackingMode);
  const isPanicActive = useLocationStore(selectIsPanicActive);

  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);

  const requestLocationPermission = useCallback(async (): Promise<boolean> => {
    try {
      const { status: foregroundStatus } =
        await Location.requestForegroundPermissionsAsync();

      if (foregroundStatus !== 'granted') {
        setLocationError(
          'Izin lokasi diperlukan untuk menemukan layanan darurat terdekat.'
        );
        return false;
      }

      return true;
    } catch (error) {
      setLocationError('Gagal meminta izin lokasi: ' + String(error));
      return false;
    }
  }, [setLocationError]);

  const stopTracking = useCallback(() => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }
    setIsTracking(false);
  }, [setIsTracking]);

  const startTracking = useCallback(
    async (mode: TrackingMode = 'NORMAL') => {
      stopTracking();

      const hasPermission = await requestLocationPermission();
      if (!hasPermission) return;

      try {
        setIsTracking(true);
        setLocationError(null);

        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
          const fastLocation: UserLocation = {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
            accuracy: lastKnown.coords.accuracy,
            altitude: lastKnown.coords.altitude,
            altitudeAccuracy: lastKnown.coords.altitudeAccuracy,
            heading: lastKnown.coords.heading,
            speed: lastKnown.coords.speed,
            timestamp: lastKnown.timestamp,
          };
          setUserLocation(fastLocation);
          setNearbyAmbulances(getMockAmbulances(fastLocation));
          setNearbyHospitals(getMockHospitals(fastLocation));
        }

        const initialPosition = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const initialLocation: UserLocation = {
          latitude: initialPosition.coords.latitude,
          longitude: initialPosition.coords.longitude,
          accuracy: initialPosition.coords.accuracy,
          altitude: initialPosition.coords.altitude,
          altitudeAccuracy: initialPosition.coords.altitudeAccuracy,
          heading: initialPosition.coords.heading,
          speed: initialPosition.coords.speed,
          timestamp: initialPosition.timestamp,
        };

        setUserLocation(initialLocation);

        setNearbyAmbulances(getMockAmbulances(initialLocation));
        setNearbyHospitals(getMockHospitals(initialLocation));

        const accuracy =
          mode === 'EMERGENCY'
            ? Location.Accuracy.BestForNavigation
            : mode === 'NORMAL'
            ? Location.Accuracy.High
            : Location.Accuracy.Balanced;

        locationSubscriptionRef.current = await Location.watchPositionAsync(
          {
            accuracy,
            distanceInterval: TRACKING_DISTANCE_INTERVAL[mode], // Adaptif: 1m/10m/50m
            timeInterval: TRACKING_TIME_INTERVAL[mode],         // Adaptif: 1s/5s/30s
          },
          (position) => {
            const newLocation: UserLocation = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              altitude: position.coords.altitude,
              altitudeAccuracy: position.coords.altitudeAccuracy,
              heading: position.coords.heading,
              speed: position.coords.speed,
              timestamp: position.timestamp,
            };

            setUserLocation(newLocation);

            setNearbyAmbulances(getMockAmbulances(newLocation));
            setNearbyHospitals(getMockHospitals(newLocation));
          }
        );
      } catch (error) {
        setIsTracking(false);
        setLocationError(
          'Gagal memulai tracking lokasi: ' + String(error)
        );
      }
    },
    [
      stopTracking,
      requestLocationPermission,
      setIsTracking,
      setLocationError,
      setUserLocation,
      setNearbyAmbulances,
      setNearbyHospitals,
    ]
  );

  useEffect(() => {
    if (trackingMode !== 'IDLE') {
      startTracking(trackingMode);
    } else {
      stopTracking();
    }

    return () => {
      stopTracking();
    };
  }, [trackingMode]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    startTracking,
    stopTracking,
    requestLocationPermission,
  };
};

export default useLocationTracking;

