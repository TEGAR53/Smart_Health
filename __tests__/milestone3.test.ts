// ============================================================
// __tests__/milestone3.test.ts
// Unit Tests — Milestone 3: Real-Time Data Pipeline & Background Processing
// Deliverables:
// 1. RxJS Pipeline (debounceTime, distinctUntilChanged, switchMap)
// 2. Real-time data updates (WebSocket / Telemetry Stream)
// 3. Graceful Offline Fallbacks & Background AppState Task Handling
// ============================================================

import { Subject, Subscription } from 'rxjs';
import {
  createFacilitySearchPipeline,
  filterFacilitiesSync,
} from '../src/services/reactiveSearchPipeline';
import {
  RealtimeEmergencyStreamManager,
  evolveTelemetrySnapshot,
} from '../src/services/realtimeEmergencyStream';
import {
  loadFacilitiesSnapshot,
  loadOfflineOutbox,
  saveFacilitiesSnapshot,
} from '../src/services/offlineFallbackCache';
import {
  backupMedicalDataToSupabase,
  buildSafeSosMedicalSummary,
  fetchHospitalsFromSupabase,
  restoreMedicalDataFromSupabase,
  signInWithSupabase,
  submitSosDispatchToSupabase,
} from '../src/services/supabaseClient';
import { getMockAmbulances, getMockHospitals } from '../src/utils/mockData';
import { MAP_CONFIG } from '../src/constants';
import { FacilitySearchResult, SearchQueryPayload } from '../src/types';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Milestone 3: Real-Time Pipeline, RxJS & Graceful Offline Fallbacks', () => {
  const userCoord = MAP_CONFIG.DEFAULT_LOCATION;
  const sampleAmbulances = getMockAmbulances(userCoord);
  const sampleHospitals = getMockHospitals(userCoord);

  // ── 1. RxJS Search & Filter Pipeline ─────────────────────────
  describe('Deliverable 1: RxJS Pipeline (debounceTime, distinctUntilChanged, switchMap)', () => {
    let subscription: Subscription | null = null;

    afterEach(() => {
      subscription?.unsubscribe();
      subscription = null;
    });

    it('menunda ketikan cepat dengan debounceTime & menghindari duplikasi dengan distinctUntilChanged', async () => {
      const input$ = new Subject<SearchQueryPayload>();
      const results: FacilitySearchResult[] = [];

      subscription = createFacilitySearchPipeline(input$, {
        debounceMs: 60,
        simulatedLatencyMs: 10,
        getDataSource: () => ({
          ambulances: sampleAmbulances,
          hospitals: sampleHospitals,
          isOffline: false,
        }),
      }).subscribe((res) => results.push(res));

      // Ketikan cepat berturut-turut dalam < 60ms (harus di-debounce jadi 1 kali)
      input$.next({ query: 's', filter: 'ALL' });
      input$.next({ query: 'si', filter: 'ALL' });
      input$.next({ query: 'sil', filter: 'ALL' });
      input$.next({ query: 'siloam', filter: 'ALL' });

      await delay(120);
      expect(results).toHaveLength(1);
      expect(results[0].query).toBe('siloam');
      expect(results[0].hospitals.some((h) => h.name.includes('Siloam'))).toBe(true);

      // Input identik (termasuk spasi/kapital berbeda) harus diabaikan oleh distinctUntilChanged
      input$.next({ query: '  SILOAM ', filter: 'ALL' });
      await delay(120);
      expect(results).toHaveLength(1);
    });

    it('membatalkan pencarian asinkron lama dengan switchMap saat query baru datang', async () => {
      const input$ = new Subject<SearchQueryPayload>();
      const results: FacilitySearchResult[] = [];

      subscription = createFacilitySearchPipeline(input$, {
        debounceMs: 20,
        simulatedLatencyMs: 80, // async latency lebih lama dari jeda input berikutnya
        getDataSource: () => ({
          ambulances: sampleAmbulances,
          hospitals: sampleHospitals,
          isOffline: false,
        }),
      }).subscribe((res) => results.push(res));

      // Query 1: melewati debounce (20ms) dan mulai async (80ms)
      input$.next({ query: 'medistra', filter: 'ALL' });
      await delay(45); // Query 1 masih berjalan (baru 25ms dari 80ms)

      // Query 2 masuk -> switchMap harus membatalkan Query 1!
      input$.next({ query: 'soetomo', filter: 'ALL' });
      await delay(160);

      expect(results).toHaveLength(1);
      expect(results[0].query).toBe('soetomo');
    });

    it('menyaring kategori ICU_ONLY, AVAILABLE_AMBULANCE, dan GEOFENCE_ONLY secara akurat', () => {
      const icuOnly = filterFacilitiesSync('', 'ICU_ONLY', {
        ambulances: sampleAmbulances,
        hospitals: sampleHospitals,
        isOffline: false,
      });
      expect(icuOnly.hospitals.every((h) => h.hasICU)).toBe(true);
      expect(icuOnly.hospitals.length).toBeGreaterThan(0);

      const availableAmb = filterFacilitiesSync('', 'AVAILABLE_AMBULANCE', {
        ambulances: sampleAmbulances,
        hospitals: sampleHospitals,
        isOffline: false,
      });
      expect(availableAmb.ambulances.every((a) => a.status === 'AVAILABLE')).toBe(true);

      const geofenceOnly = filterFacilitiesSync('', 'GEOFENCE_ONLY', {
        ambulances: sampleAmbulances,
        hospitals: sampleHospitals,
        isOffline: true,
      });
      expect(geofenceOnly.source).toBe('OFFLINE_CACHE');
      expect(geofenceOnly.hospitals.every((h) => h.isInsideGeofence)).toBe(true);
    });
  });

  // ── 2. Real-Time Telemetry Evolution ──────────────────────────
  describe('Deliverable 2: Integrasi Pembaruan Data Real-Time', () => {
    it('memperbarui posisi ambulans, jarak Haversine, dan ETA secara real-time', () => {
      const tick1 = evolveTelemetrySnapshot(sampleAmbulances, sampleHospitals, userCoord, 1);
      const tick2 = evolveTelemetrySnapshot(tick1.ambulances, tick1.hospitals, userCoord, 2);

      expect(tick1.ambulances).toHaveLength(sampleAmbulances.length);
      expect(tick2.hospitals).toHaveLength(sampleHospitals.length);
      expect(tick2.message).toContain('Telemetry #2');
      // Koordinat berubah seiring tick
      const prevAmb = sampleAmbulances.find((a) => a.id === 'AMB-001');
      const movedAmb = tick1.ambulances.find((a) => a.id === 'AMB-001');
      expect(movedAmb?.location.latitude).not.toBe(prevAmb?.location.latitude);
    });
  });

  // ── 3. Graceful Offline Fallbacks & Background Sync ───────────
  describe('Deliverable 3: Graceful Offline Fallbacks & Background Task Processing', () => {
    let manager: RealtimeEmergencyStreamManager;

    beforeEach(() => {
      manager = new RealtimeEmergencyStreamManager();
    });

    afterEach(() => {
      manager.stop();
    });

    it('beralih ke OFFLINE_FALLBACK tanpa error, mengantrekan event SOS, dan sinkron otomatis saat online', async () => {
      await saveFacilitiesSnapshot(sampleAmbulances, sampleHospitals);

      const statusHistory: string[] = [];
      let latestChannel = '';
      let latestQueueLength = 0;

      await manager.start({
        activeIntervalMs: 60000,
        backgroundIntervalMs: 60000,
        getUserLocation: () => userCoord,
        onTelemetryReceived: (evt) => {
          latestChannel = evt.channel;
        },
        onConnectionChanged: (status) => {
          statusHistory.push(status);
        },
        onQueueUpdated: (queue) => {
          latestQueueLength = queue.length;
        },
      });

      // Simulasikan koneksi terputus
      await manager.setOfflineSimulation(true);
      expect(manager.getStatus()).toBe('OFFLINE_FALLBACK');
      expect(latestChannel).toBe('OFFLINE_CACHE');

      // Snapshot cache offline tetap tersedia
      const cached = await loadFacilitiesSnapshot();
      expect(cached?.hospitals.length).toBeGreaterThan(0);

      // Kirim sinyal Panic saat offline -> masuk ke outbox queue
      const dispatchOffline = await manager.dispatchEmergencyEvent('PANIC_DISPATCH', {
        latitude: userCoord.latitude,
        longitude: userCoord.longitude,
      });
      expect(dispatchOffline.delivered).toBe(false);
      expect(dispatchOffline.queued).toBe(true);
      expect(latestQueueLength).toBe(1);

      const persistedQueue = await loadOfflineOutbox();
      expect(persistedQueue).toHaveLength(1);

      // Pulihkan koneksi -> status kembali ONLINE & antrean ter-flush otomatis
      await manager.setOfflineSimulation(false);
      expect(manager.getStatus()).toBe('ONLINE');
      expect(latestQueueLength).toBe(0);

      const queueAfterSync = await loadOfflineOutbox();
      expect(queueAfterSync).toHaveLength(0);
      expect(statusHistory).toContain('OFFLINE_FALLBACK');
    });

    it('menangani transisi AppState background -> active dengan penyimpanan snapshot & resync', async () => {
      let receivedCount = 0;

      await manager.start({
        activeIntervalMs: 60000,
        backgroundIntervalMs: 60000,
        getUserLocation: () => userCoord,
        onTelemetryReceived: () => {
          receivedCount += 1;
        },
        onConnectionChanged: () => {},
        onQueueUpdated: () => {},
      });

      const countBeforeBg = receivedCount;
      await manager.handleAppStateChange('background');
      const snapshotAfterBg = await loadFacilitiesSnapshot();
      expect(snapshotAfterBg).not.toBeNull();

      await manager.handleAppStateChange('active');
      expect(receivedCount).toBeGreaterThan(countBeforeBg);
    });
  });

  // ── 4. RS UMM & Radar Rumah Sakit Se-Indonesia ────────────────
  describe('Indonesian Hospitals Radar & RS Universitas Muhammadiyah Malang', () => {
    it('menyertakan RS Universitas Muhammadiyah Malang dengan koordinat & info IGD akurat', () => {
      const ummCoord = { latitude: -7.92488, longitude: 112.59974 };
      const hospitalsFromMalang = getMockHospitals(ummCoord);

      const rsUmm = hospitalsFromMalang.find((h) => h.id === 'ID-MLG-UMM');
      expect(rsUmm).toBeDefined();
      expect(rsUmm?.name).toBe('RS Universitas Muhammadiyah Malang');
      expect(rsUmm?.city).toBe('Malang');
      expect(rsUmm?.distanceKm).toBeCloseTo(0, 2);
      expect(rsUmm?.isInsideGeofence).toBe(true);
      expect(rsUmm?.hasICU).toBe(true);

      // Pencarian berdasarkan singkatan 'UMM' maupun kota 'Malang' terbaca jelas
      const searchUmm = filterFacilitiesSync('umm', 'ALL', {
        ambulances: sampleAmbulances,
        hospitals: hospitalsFromMalang,
        isOffline: false,
      });
      expect(searchUmm.hospitals.some((h) => h.id === 'ID-MLG-UMM')).toBe(true);
    });

    it('mencakup rumah sakit rujukan nasional dari Aceh hingga Papua tanpa duplikasi', () => {
      const allIndonesianHospitals = getMockHospitals(userCoord, [
        {
          id: 'OSM-99999',
          name: 'Rumah Sakit Umum Daerah Kota Batu',
          shortName: 'RSUD Kota Batu',
          address: 'Kota Batu',
          city: 'Batu',
          province: 'Jawa Timur',
          location: { latitude: -7.8825, longitude: 112.5364 },
          phone: '(0341) 591234',
          emergencyPhone: '119',
          distanceKm: 0,
          isInsideGeofence: false,
          availableBeds: 20,
          hasICU: true,
          hasTraumaCenter: false,
          source: 'OSM_LIVE',
        },
      ]);

      expect(allIndonesianHospitals.some((h) => h.city === 'Banda Aceh')).toBe(true);
      expect(allIndonesianHospitals.some((h) => h.city === 'Jayapura')).toBe(true);
      expect(allIndonesianHospitals.some((h) => h.city === 'Makassar')).toBe(true);
      expect(allIndonesianHospitals.some((h) => h.id === 'OSM-99999')).toBe(true);
    });

    it('menjangkarkan ulang ambulans dan RS dari Jakarta ke Malang saat GPS user di Malang masuk', async () => {
      const streamManager = new RealtimeEmergencyStreamManager();
      let currentGps: { latitude: number; longitude: number } | null = null;
      let latestNearestHospitalName = '';
      let latestNearestAmbHospital = '';

      await streamManager.start({
        activeIntervalMs: 60000,
        backgroundIntervalMs: 60000,
        getUserLocation: () => currentGps,
        onTelemetryReceived: (evt) => {
          latestNearestHospitalName = evt.hospitals[0]?.name ?? '';
          latestNearestAmbHospital = evt.ambulances[0]?.hospitalName ?? '';
        },
        onConnectionChanged: () => {},
        onQueueUpdated: () => {},
      });

      // GPS Malang (sekitar RS UMM) masuk setelah boot
      currentGps = { latitude: -7.925, longitude: 112.600 };
      await streamManager.syncWithUserLocation(currentGps);

      expect(latestNearestHospitalName).toBe('RS Universitas Muhammadiyah Malang');
      expect(latestNearestAmbHospital).toBe('RS UMM');

      streamManager.stop();
    });

    it('mengambil data RS dari Supabase dan mengirim sinyal SOS ketika konfigurasi aktif', async () => {
      process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';

      const hospitals = await fetchHospitalsFromSupabase({
        latitude: -7.92488,
        longitude: 112.59974,
      });
      expect(hospitals.length).toBeGreaterThan(0);
      expect(hospitals[0].source).toBe('SUPABASE');
      expect(hospitals[0].name).toBe('RS Universitas Muhammadiyah Malang');

      const delivered = await submitSosDispatchToSupabase('LIVE-TEST-1', 'PANIC_DISPATCH', {
        location: { latitude: -7.92488, longitude: 112.59974 },
        nearestHospitalId: 'ID-MLG-UMM',
      });
      expect(delivered).toBe(true);
    });

    it('menyaring NIK dari ringkasan medis SOS dan mendukung Login + Backup/Restore RLS Supabase', async () => {
      process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';

      const fullProfile = {
        nik: '3573012345670001',
        fullName: 'Gacor Pratama',
        birthDate: '2001-04-15',
        bloodType: 'O+' as const,
        allergies: ['Penisilin'],
        chronicDiseases: ['Asma Ringan'],
        currentMedications: [],
        emergencyNotes: 'Bawa inhaler',
        bpjsNumber: '0001234567890',
        updatedAt: Date.now(),
      };

      const safeSummary = buildSafeSosMedicalSummary(fullProfile);
      expect(safeSummary?.firstName).toBe('Gacor');
      expect(safeSummary?.bloodType).toBe('O+');
      expect(safeSummary?.allergies).toContain('Penisilin');
      // Pastikan NIK dan BPJS tidak bocor ke tabel publik SOS
      expect((safeSummary as Record<string, unknown>)?.nik).toBeUndefined();
      expect((safeSummary as Record<string, unknown>)?.bpjsNumber).toBeUndefined();

      const authRes = await signInWithSupabase('gacor@umm.ac.id', 'rahasia123');
      expect(authRes.user?.id).toBe('user-test-1');

      const contacts = [
        {
          id: 'c-umm-1',
          name: 'dr. Ahmad',
          relation: 'Dokter',
          phoneNumber: '08123456789',
          isPrimary: true,
        },
      ];

      const backupRes = await backupMedicalDataToSupabase(
        authRes.user!.id,
        fullProfile,
        contacts
      );
      expect(backupRes.success).toBe(true);

      const restored = await restoreMedicalDataFromSupabase(authRes.user!.id);
      expect(restored.profile?.fullName).toBe('Gacor Pratama');
      expect(restored.profile?.nik).toBe('3573012345670001');
      expect(restored.contacts).toHaveLength(1);
      expect(restored.contacts[0].name).toBe('dr. Ahmad');
    });
  });
});
