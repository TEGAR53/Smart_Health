// ============================================================
// __tests__/locationStore.test.ts
// Unit Tests — Zustand locationStore (UDF Architecture)
// Milestone 1: Validasi State Management
// ============================================================

import { useLocationStore } from '../src/store/locationStore';
import { UserLocation } from '../src/types';

// Helper act untuk sync store execution tanpa ketergantungan react renderer
const act = (fn: () => void) => fn();

// Helper: reset store ke initial state sebelum setiap test
const resetStore = () => {
  useLocationStore.setState({
    userLocation: null,
    trackingMode: 'IDLE',
    isTracking: false,
    locationError: null,
    nearbyAmbulances: [],
    nearestAmbulance: null,
    nearbyHospitals: [],
    nearestHospital: null,
    isPanicActive: false,
    panicTimestamp: null,
  });
};

const mockLocation: UserLocation = {
  latitude: -6.2088,
  longitude: 106.8456,
  accuracy: 5,
  altitude: 10,
  altitudeAccuracy: 3,
  heading: 90,
  speed: 0,
  timestamp: Date.now(),
};

describe('locationStore — Zustand UDF Architecture', () => {
  beforeEach(() => {
    resetStore();
  });

  // ── Initial State ──────────────────────────────────────
  describe('Initial State', () => {
    it('memiliki state awal yang benar', () => {
      const state = useLocationStore.getState();
      expect(state.userLocation).toBeNull();
      expect(state.trackingMode).toBe('IDLE');
      expect(state.isTracking).toBe(false);
      expect(state.locationError).toBeNull();
      expect(state.nearbyAmbulances).toHaveLength(0);
      expect(state.nearestAmbulance).toBeNull();
      expect(state.isPanicActive).toBe(false);
      expect(state.panicTimestamp).toBeNull();
    });
  });

  // ── setUserLocation ────────────────────────────────────
  describe('setUserLocation', () => {
    it('memperbarui userLocation dengan data baru', () => {
      act(() => {
        useLocationStore.getState().setUserLocation(mockLocation);
      });
      const { userLocation } = useLocationStore.getState();
      expect(userLocation).not.toBeNull();
      expect(userLocation?.latitude).toBe(-6.2088);
      expect(userLocation?.longitude).toBe(106.8456);
    });

    it('membersihkan locationError saat lokasi berhasil diperbarui', () => {
      act(() => {
        useLocationStore.getState().setLocationError('Error sebelumnya');
        useLocationStore.getState().setUserLocation(mockLocation);
      });
      const { locationError } = useLocationStore.getState();
      expect(locationError).toBeNull();
    });
  });

  // ── setTrackingMode ────────────────────────────────────
  describe('setTrackingMode', () => {
    it('mengubah tracking mode ke NORMAL', () => {
      act(() => {
        useLocationStore.getState().setTrackingMode('NORMAL');
      });
      expect(useLocationStore.getState().trackingMode).toBe('NORMAL');
    });

    it('mengubah tracking mode ke EMERGENCY', () => {
      act(() => {
        useLocationStore.getState().setTrackingMode('EMERGENCY');
      });
      expect(useLocationStore.getState().trackingMode).toBe('EMERGENCY');
    });
  });

  // ── activatePanic / deactivatePanic ───────────────────
  describe('Panic Actions', () => {
    it('mengaktifkan panic mode dengan benar', () => {
      act(() => {
        useLocationStore.getState().activatePanic();
      });
      const state = useLocationStore.getState();
      expect(state.isPanicActive).toBe(true);
      expect(state.panicTimestamp).not.toBeNull();
      expect(state.trackingMode).toBe('EMERGENCY');
    });

    it('menonaktifkan panic mode dan kembali ke NORMAL', () => {
      act(() => {
        useLocationStore.getState().activatePanic();
        useLocationStore.getState().deactivatePanic();
      });
      const state = useLocationStore.getState();
      expect(state.isPanicActive).toBe(false);
      expect(state.panicTimestamp).toBeNull();
      expect(state.trackingMode).toBe('NORMAL');
    });

    it('mencatat timestamp saat panic diaktifkan', () => {
      const before = Date.now();
      act(() => {
        useLocationStore.getState().activatePanic();
      });
      const after = Date.now();
      const { panicTimestamp } = useLocationStore.getState();
      expect(panicTimestamp).not.toBeNull();
      expect(panicTimestamp!).toBeGreaterThanOrEqual(before);
      expect(panicTimestamp!).toBeLessThanOrEqual(after);
    });
  });

  // ── setNearbyAmbulances ────────────────────────────────
  describe('setNearbyAmbulances', () => {
    const mockAmbulances = [
      {
        id: 'AMB-001',
        plateNumber: 'B 1234 RSP',
        driverName: 'Ahmad',
        status: 'AVAILABLE' as const,
        location: { latitude: -6.21, longitude: 106.85 },
        distanceKm: 0.5,
        estimatedArrivalMinutes: 2,
        hospitalName: 'RS Test',
        phoneNumber: '119',
      },
      {
        id: 'AMB-002',
        plateNumber: 'B 5678 RSP',
        driverName: 'Budi',
        status: 'ON_MISSION' as const,
        location: { latitude: -6.22, longitude: 106.86 },
        distanceKm: 2.1,
        estimatedArrivalMinutes: 8,
        hospitalName: 'RS Test 2',
        phoneNumber: '119',
      },
    ];

    it('memperbarui nearbyAmbulances dan nearestAmbulance', () => {
      act(() => {
        useLocationStore.getState().setNearbyAmbulances(mockAmbulances);
      });
      const state = useLocationStore.getState();
      expect(state.nearbyAmbulances).toHaveLength(2);
      expect(state.nearestAmbulance?.id).toBe('AMB-001');
    });

    it('mengatur nearestAmbulance ke null jika array kosong', () => {
      act(() => {
        useLocationStore.getState().setNearbyAmbulances([]);
      });
      expect(useLocationStore.getState().nearestAmbulance).toBeNull();
    });
  });

  // ── setNearbyHospitals ─────────────────────────────────
  describe('setNearbyHospitals', () => {
    const mockHospitals = [
      {
        id: 'HOSP-001',
        name: 'RSUD Test',
        address: 'Jl. Test No. 1',
        location: { latitude: -6.21, longitude: 106.85 },
        phone: '021-123456',
        emergencyPhone: '119',
        distanceKm: 1.2,
        isInsideGeofence: true,
        availableBeds: 10,
        hasICU: true,
        hasTraumaCenter: true,
      },
    ];

    it('memperbarui nearbyHospitals dan nearestHospital', () => {
      act(() => {
        useLocationStore.getState().setNearbyHospitals(mockHospitals);
      });
      const state = useLocationStore.getState();
      expect(state.nearbyHospitals).toHaveLength(1);
      expect(state.nearestHospital?.id).toBe('HOSP-001');
    });
  });

  // ── setLocationError ───────────────────────────────────
  describe('setLocationError', () => {
    it('menyimpan pesan error', () => {
      act(() => {
        useLocationStore.getState().setLocationError('GPS tidak tersedia');
      });
      expect(useLocationStore.getState().locationError).toBe('GPS tidak tersedia');
    });

    it('menghapus error dengan nilai null', () => {
      act(() => {
        useLocationStore.getState().setLocationError('Error');
        useLocationStore.getState().setLocationError(null);
      });
      expect(useLocationStore.getState().locationError).toBeNull();
    });
  });

  // ── Theme & Siren Actions ─────────────────────────────
  describe('Theme and Siren Actions', () => {
    it('dapat beralih antara light mode dan dark mode', () => {
      expect(useLocationStore.getState().themeMode).toBe('light');

      act(() => {
        useLocationStore.getState().toggleThemeMode();
      });
      expect(useLocationStore.getState().themeMode).toBe('dark');

      act(() => {
        useLocationStore.getState().toggleThemeMode();
      });
      expect(useLocationStore.getState().themeMode).toBe('light');
    });

    it('dapat mengaktifkan dan mematikan sinyal getar sirine darurat', () => {
      expect(useLocationStore.getState().isSirenActive).toBe(false);

      act(() => {
        useLocationStore.getState().toggleSiren();
      });
      expect(useLocationStore.getState().isSirenActive).toBe(true);

      act(() => {
        useLocationStore.getState().toggleSiren();
      });
      expect(useLocationStore.getState().isSirenActive).toBe(false);
    });
  });
});

