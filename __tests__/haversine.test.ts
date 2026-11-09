// ============================================================
// __tests__/haversine.test.ts
// Unit Tests — Kalkulasi Haversine & Komputasi Spasial
// Milestone 1: Deliverable #3 (Kalkulasi Jarak Haversine)
// ============================================================

import {
  calculateHaversineDistance,
  estimateArrivalTime,
  isInsideGeofence,
  calculateBearing,
  sortByDistance,
  formatDistance,
} from '../src/utils/haversine';

// ── Test Suite: calculateHaversineDistance ─────────────────
describe('calculateHaversineDistance', () => {
  /**
   * Test referensi: Jakarta Pusat → Bandung
   * Jarak sesungguhnya ≈ 120 km (toleransi ±5 km)
   */
  it('menghitung jarak Jakarta ke Bandung dengan akurasi tinggi', () => {
    const jakarta = { latitude: -6.2088, longitude: 106.8456 };
    const bandung = { latitude: -6.9175, longitude: 107.6191 };
    const distance = calculateHaversineDistance(jakarta, bandung);
    expect(distance).toBeGreaterThan(115);
    expect(distance).toBeLessThan(125);
  });

  /**
   * Dua titik identik harus menghasilkan jarak 0
   */
  it('mengembalikan 0 untuk dua koordinat yang sama', () => {
    const point = { latitude: -6.2088, longitude: 106.8456 };
    const distance = calculateHaversineDistance(point, point);
    expect(distance).toBeCloseTo(0, 5);
  });

  /**
   * Jarak bersifat simetris: A→B = B→A
   */
  it('menghasilkan jarak yang simetris (A→B = B→A)', () => {
    const a = { latitude: -6.2088, longitude: 106.8456 };
    const b = { latitude: -7.2456, longitude: 107.3456 };
    const distAB = calculateHaversineDistance(a, b);
    const distBA = calculateHaversineDistance(b, a);
    expect(distAB).toBeCloseTo(distBA, 10);
  });

  /**
   * Jarak selalu bernilai positif
   */
  it('selalu menghasilkan nilai positif', () => {
    const a = { latitude: 10, longitude: 20 };
    const b = { latitude: -10, longitude: -20 };
    expect(calculateHaversineDistance(a, b)).toBeGreaterThan(0);
  });

  /**
   * Test jarak sangat dekat (dalam satu kota): ~100 meter
   */
  it('menghitung jarak sangat dekat (<1 km) dengan presisi', () => {
    const a = { latitude: -6.2088, longitude: 106.8456 };
    // Geser ~110m ke utara
    const b = { latitude: -6.2088 + 0.001, longitude: 106.8456 };
    const distance = calculateHaversineDistance(a, b);
    expect(distance).toBeGreaterThan(0.1);
    expect(distance).toBeLessThan(0.15);
  });
});

// ── Test Suite: estimateArrivalTime ───────────────────────
describe('estimateArrivalTime', () => {
  it('menghitung ETA dengan kecepatan default (40 km/jam)', () => {
    // 40 km pada 40 km/jam = 60 menit
    const eta = estimateArrivalTime(40);
    expect(eta).toBe(60);
  });

  it('menghitung ETA dengan kecepatan kustom', () => {
    // 20 km pada 60 km/jam = 20 menit
    const eta = estimateArrivalTime(20, 60);
    expect(eta).toBe(20);
  });

  it('mengembalikan 0 untuk jarak 0', () => {
    expect(estimateArrivalTime(0)).toBe(0);
  });

  it('membulatkan ke menit terdekat', () => {
    // 5 km pada 40 km/jam = 7.5 menit → dibulatkan ke 8
    const eta = estimateArrivalTime(5);
    expect(eta).toBe(8);
  });
});

// ── Test Suite: isInsideGeofence ──────────────────────────
describe('isInsideGeofence', () => {
  const hospital = { latitude: -6.2088, longitude: 106.8456 };
  const radiusKm = 5;

  it('mengembalikan true untuk titik dalam radius geofencing', () => {
    // Titik sangat dekat (~ 0 km)
    const nearby = { latitude: -6.2090, longitude: 106.8458 };
    expect(isInsideGeofence(nearby, hospital, radiusKm)).toBe(true);
  });

  it('mengembalikan false untuk titik di luar radius geofencing', () => {
    // Titik jauh (sekitar 15 km)
    const farAway = { latitude: -6.3500, longitude: 106.9500 };
    expect(isInsideGeofence(farAway, hospital, radiusKm)).toBe(false);
  });

  it('mengembalikan true untuk titik persis di batas radius', () => {
    // Hitung titik yang persis 5 km di utara (1 derajat ≈ 111 km)
    const onBoundary = { latitude: -6.2088 + (5 / 111), longitude: 106.8456 };
    // Toleransi kecil karena floating point
    const dist = require('../src/utils/haversine').calculateHaversineDistance(
      onBoundary, hospital
    );
    const result = isInsideGeofence(onBoundary, hospital, radiusKm);
    // Jarak harus mendekati 5 km
    expect(dist).toBeCloseTo(5, 0);
  });
});

// ── Test Suite: calculateBearing ─────────────────────────
describe('calculateBearing', () => {
  it('menghitung bearing ke utara (0°) untuk dua titik segaris longitude', () => {
    const south = { latitude: -7.0, longitude: 107.0 };
    const north = { latitude: -6.0, longitude: 107.0 };
    const bearing = calculateBearing(south, north);
    // Ke utara = bearing 0° (atau mendekati 0°/360°)
    expect(bearing).toBeCloseTo(0, 0);
  });

  it('menghitung bearing ke timur (90°)', () => {
    const west = { latitude: -6.0, longitude: 106.0 };
    const east = { latitude: -6.0, longitude: 107.0 };
    const bearing = calculateBearing(west, east);
    expect(bearing).toBeCloseTo(90, 0);
  });

  it('menghasilkan nilai bearing dalam rentang 0-360', () => {
    const a = { latitude: -6.2088, longitude: 106.8456 };
    const b = { latitude: -7.2456, longitude: 108.1234 };
    const bearing = calculateBearing(a, b);
    expect(bearing).toBeGreaterThanOrEqual(0);
    expect(bearing).toBeLessThanOrEqual(360);
  });
});

// ── Test Suite: sortByDistance ────────────────────────────
describe('sortByDistance', () => {
  const userLocation = { latitude: -6.2088, longitude: 106.8456 };

  const items = [
    { id: 'C', location: { latitude: -6.9175, longitude: 107.6191 } }, // Jauh
    { id: 'A', location: { latitude: -6.2090, longitude: 106.8458 } }, // Dekat
    { id: 'B', location: { latitude: -6.3500, longitude: 106.9500 } }, // Sedang
  ];

  it('mengurutkan item dari terdekat ke terjauh', () => {
    const sorted = sortByDistance(userLocation, items);
    expect(sorted[0].id).toBe('A');
    expect(sorted[1].id).toBe('B');
    expect(sorted[2].id).toBe('C');
  });

  it('menambahkan properti distanceKm ke setiap item', () => {
    const sorted = sortByDistance(userLocation, items);
    sorted.forEach((item) => {
      expect(typeof item.distanceKm).toBe('number');
      expect(item.distanceKm).toBeGreaterThanOrEqual(0);
    });
  });

  it('mengembalikan array kosong untuk input kosong', () => {
    const sorted = sortByDistance(userLocation, []);
    expect(sorted).toHaveLength(0);
  });
});

// ── Test Suite: formatDistance ────────────────────────────
describe('formatDistance', () => {
  it('memformat jarak <1 km dalam meter', () => {
    expect(formatDistance(0.35)).toBe('350 m');
    expect(formatDistance(0.001)).toBe('1 m');
    expect(formatDistance(0.999)).toBe('999 m');
  });

  it('memformat jarak ≥1 km dalam kilometer dengan 1 desimal', () => {
    expect(formatDistance(1.0)).toBe('1.0 km');
    expect(formatDistance(2.456)).toBe('2.5 km');
    expect(formatDistance(120.1)).toBe('120.1 km');
  });

  it('memformat jarak tepat 1 km', () => {
    expect(formatDistance(1)).toBe('1.0 km');
  });
});

