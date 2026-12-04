// ============================================================
// src/services/realtimeEmergencyStream.ts
// Real-Time Data Pipeline (WebSocket + RxJS Stream) & Background Task Sync
// Milestone 3: Deliverable #2 & Deliverable #3
//
// Menangani:
// - Pembaruan data real-time ambulans & kapasitas IGD RS (WebSocket / Event Stream)
// - Penanganan kondisi koneksi terputus (Graceful Offline Fallbacks)
// - Penanganan event background (AppState throttling & outbox flush saat aktif)
// ============================================================

import { BehaviorSubject, Subscription, interval, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import {
  AmbulanceUnit,
  AppLifecycleState,
  Coordinates,
  Hospital,
  OfflineQueuedEvent,
  RealtimeConnectionStatus,
  RealtimeTelemetryEvent,
} from '../types';
import { MAP_CONFIG } from '../constants';
import { calculateHaversineDistance, estimateArrivalTime, isInsideGeofence } from '../utils/haversine';
import { GEOFENCE_RADIUS_KM, getMockAmbulances, getMockHospitals } from '../utils/mockData';
import {
  getCachedOsmHospitals,
  scanLiveIndonesiaHospitalsAround,
} from './overpassHospitalRadar';
import {
  fetchAmbulancesFromSupabase,
  fetchHospitalsFromSupabase,
  isSupabaseConfigured,
  submitSosDispatchToSupabase,
  subscribeSupabaseRealtime,
} from './supabaseClient';
import {
  createOfflineEvent,
  loadFacilitiesSnapshot,
  loadOfflineOutbox,
  saveFacilitiesSnapshot,
  saveOfflineOutbox,
} from './offlineFallbackCache';

export interface RealtimeStreamConfig {
  wsUrl?: string;
  activeIntervalMs?: number;
  backgroundIntervalMs?: number;
  getUserLocation: () => Coordinates | null;
  onTelemetryReceived: (event: RealtimeTelemetryEvent) => void;
  onConnectionChanged: (status: RealtimeConnectionStatus) => void;
  onQueueUpdated: (queue: OfflineQueuedEvent[]) => void;
  onLastSyncedUpdated?: (timestamp: number) => void;
}

/**
 * Menghasilkan pembaruan telemetri real-time (pergerakan unit ambulans & bed RS)
 * untuk mensimulasikan event stream WebSocket / Firebase / Supabase secara deterministik.
 */
export function evolveTelemetrySnapshot(
  currentAmbulances: AmbulanceUnit[],
  currentHospitals: Hospital[],
  userCoord: Coordinates,
  tick: number
): { ambulances: AmbulanceUnit[]; hospitals: Hospital[]; message: string } {
  const baseAmbulances =
    currentAmbulances.length > 0 ? currentAmbulances : getMockAmbulances(userCoord);
  const liveOsm = getCachedOsmHospitals();
  const baseHospitals =
    currentHospitals.length > 0 ? currentHospitals : getMockHospitals(userCoord, liveOsm);

  // Simulasikan pergerakan mikro ambulans yang sedang AVAILABLE / ON_MISSION
  const updatedAmbulances = baseAmbulances
    .map((amb, index) => {
      const directionLat = (tick + index) % 2 === 0 ? 0.0004 : -0.0003;
      const directionLng = (tick + index) % 3 === 0 ? -0.0004 : 0.0003;

      const nextLocation: Coordinates = {
        latitude: amb.location.latitude + directionLat,
        longitude: amb.location.longitude + directionLng,
      };

      const distanceKm = calculateHaversineDistance(userCoord, nextLocation);
      return {
        ...amb,
        location: nextLocation,
        distanceKm,
        estimatedArrivalMinutes: estimateArrivalTime(distanceKm),
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  // Simulasikan perubahan dinamis jumlah tempat tidur IGD yang tersedia
  const updatedHospitals = baseHospitals
    .map((hosp, idx) => {
      const delta = ((tick + idx) % 5 === 0 ? -1 : (tick + idx) % 7 === 0 ? 1 : 0);
      const nextBeds = Math.max(1, hosp.availableBeds + delta);
      const distanceKm = calculateHaversineDistance(userCoord, hosp.location);

      return {
        ...hosp,
        availableBeds: nextBeds,
        distanceKm,
        isInsideGeofence: isInsideGeofence(userCoord, hosp.location, GEOFENCE_RADIUS_KM),
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const leadAmb = updatedAmbulances[0];
  const message = leadAmb
    ? `Telemetry #${tick}: ${leadAmb.hospitalName} (${leadAmb.plateNumber}) berjarak ${leadAmb.distanceKm.toFixed(2)} km`
    : `Telemetry #${tick}: Data faskes diperbarui`;

  return {
    ambulances: updatedAmbulances,
    hospitals: updatedHospitals,
    message,
  };
}

/**
 * Manager Real-Time Stream berbasis RxJS & WebSocket dengan Graceful Offline Fallback
 */
export class RealtimeEmergencyStreamManager {
  private ws: WebSocket | null = null;
  private supabaseUnsubscribe: (() => void) | null = null;
  private supabaseConnected = false;
  private config: RealtimeStreamConfig | null = null;
  private streamSub: Subscription | null = null;

  private readonly connectionStatus$ = new BehaviorSubject<RealtimeConnectionStatus>('ONLINE');
  private readonly lifecycleState$ = new BehaviorSubject<AppLifecycleState>('active');
  private readonly offlineOverride$ = new BehaviorSubject<boolean>(false);

  private cachedAmbulances: AmbulanceUnit[] = [];
  private cachedHospitals: Hospital[] = [];
  private offlineQueue: OfflineQueuedEvent[] = [];
  private tickCounter = 0;
  private lastAnchoredCoord: Coordinates | null = null;
  private hasAnchoredRealLocation = false;

  /**
   * Memulai stream real-time beserta sinkronisasi cache offline awal.
   */
  public async start(config: RealtimeStreamConfig): Promise<void> {
    this.stop();
    this.config = config;

    // 1. Muat antrean outbox offline & snapshot cache dari penyimpanan aman
    this.offlineQueue = await loadOfflineOutbox();
    config.onQueueUpdated(this.offlineQueue);

    const realCoord = config.getUserLocation();
    const snapshot = await loadFacilitiesSnapshot();
    if (snapshot) {
      const closestAmbKm =
        realCoord && snapshot.ambulances.length > 0
          ? Math.min(
              ...snapshot.ambulances.map((a) =>
                calculateHaversineDistance(realCoord, a.location)
              )
            )
          : 0;

      // Hanya pakai snapshot cache jika lokasinya masih di kota yang sama (< 30 km dari GPS nyata)
      if (!realCoord || closestAmbKm <= 30) {
        this.cachedAmbulances = snapshot.ambulances;
        this.cachedHospitals = snapshot.hospitals;
      }
    }

    // 2. Hubungkan WebSocket jika endpoint disediakan & berlangganan Supabase Realtime
    if (config.wsUrl && typeof WebSocket !== 'undefined') {
      this.connectWebSocket(config.wsUrl);
    }

    if (isSupabaseConfigured()) {
      this.supabaseUnsubscribe = subscribeSupabaseRealtime(() => {
        if (!this.offlineOverride$.getValue()) {
          void this.refreshFromCloudAndEmit();
        }
      });
    }

    // 3. Bangun RxJS pipeline yang adaptif terhadap lifecycle (active vs background) & status offline
    const activeMs = config.activeIntervalMs ?? 5000;
    const backgroundMs = config.backgroundIntervalMs ?? 15000;

    this.streamSub = this.lifecycleState$
      .pipe(
        switchMap((lifecycle) => {
          const tickMs = lifecycle === 'background' ? backgroundMs : activeMs;
          return interval(tickMs);
        }),
        map(() => {
          this.tickCounter += 1;
          return this.tickCounter;
        }),
        switchMap((tick) => this.processStreamTick(tick)),
        catchError((err) => {
          console.warn('[RealtimeStream] Fallback akibat error stream:', err);
          return of(this.buildOfflineFallbackEvent('Stream dialihkan ke cache lokal (Error Recovery)'));
        })
      )
      .subscribe((event) => {
        if (event && this.config) {
          this.config.onTelemetryReceived(event);
        }
      });

    // Emit sinkronisasi awal seketika
    const initialEvent = await this.processStreamTick(0);
    if (initialEvent) {
      config.onTelemetryReceived(initialEvent);
    }
  }

  /**
   * Memastikan data ambulans & RS selalu terjangkar ke kota/koordinat GPS nyata pengguna,
   * bukan tertahan di koordinat default Jakarta saat awal boot.
   */
  private shouldReanchorFacilities(userCoord: Coordinates): boolean {
    if (!this.hasAnchoredRealLocation || !this.lastAnchoredCoord) return true;
    if (calculateHaversineDistance(this.lastAnchoredCoord, userCoord) > 5) return true;
    if (this.cachedAmbulances.length === 0) return true;

    const minAmbDist = Math.min(
      ...this.cachedAmbulances.map((a) => calculateHaversineDistance(userCoord, a.location))
    );
    return minAmbDist > 30;
  }

  /**
   * Dipanggil segera ketika GPS pengguna berhasil dikunci atau berpindah kota,
   * agar ambulans & RS sekitar langsung menyesuaikan kota pengguna (mis. Malang -> RS UMM).
   */
  public async syncWithUserLocation(userCoord: Coordinates): Promise<void> {
    if (!this.config) return;
    if (!this.shouldReanchorFacilities(userCoord)) return;

    this.hasAnchoredRealLocation = true;
    this.lastAnchoredCoord = userCoord;

    const isOffline =
      this.offlineOverride$.getValue() ||
      (typeof navigator !== 'undefined' && navigator.onLine === false);

    const osmHospitals = isOffline
      ? getCachedOsmHospitals()
      : await scanLiveIndonesiaHospitalsAround(userCoord, 15000);

    await this.hydrateWithSupabaseAndFallback(userCoord, osmHospitals, isOffline);

    const now = Date.now();
    await saveFacilitiesSnapshot(this.cachedAmbulances, this.cachedHospitals);
    this.config.onLastSyncedUpdated?.(now);

    this.config.onTelemetryReceived({
      eventId: `GPS-ANCHOR-${now}`,
      channel: isOffline
        ? 'OFFLINE_CACHE'
        : this.supabaseConnected
        ? 'SUPABASE_REALTIME'
        : 'SIMULATED_WS',
      timestamp: now,
      ambulances: this.cachedAmbulances,
      hospitals: this.cachedHospitals,
      message: `Radar terkunci di lokasi GPS Anda (${this.cachedHospitals[0]?.shortName ?? 'Sekitar'})`,
    });
  }

  /**
   * Mengambil data rumah sakit & ambulans dari Supabase lalu menggabungkan dengan
   * OpenStreetMap + direktori lokal agar selalu lengkap dan terjangkar ke kota pengguna.
   */
  private async hydrateWithSupabaseAndFallback(
    userCoord: Coordinates,
    osmHospitals: Hospital[],
    isOffline: boolean
  ): Promise<void> {
    if (!isOffline && isSupabaseConfigured()) {
      const [supaHospitals, supaAmbulances] = await Promise.all([
        fetchHospitalsFromSupabase(userCoord),
        fetchAmbulancesFromSupabase(userCoord),
      ]);

      if (supaHospitals.length > 0) {
        this.supabaseConnected = true;
        // Gabungkan RS dari Supabase dengan hasil Overpass OSM lokal
        const combinedHosp: Hospital[] = [...supaHospitals];
        for (const osm of osmHospitals) {
          const exists = supaHospitals.some(
            (sh) => calculateHaversineDistance(sh.location, osm.location) < 0.35
          );
          if (!exists) combinedHosp.push(osm);
        }
        this.cachedHospitals = combinedHosp.sort((a, b) => a.distanceKm - b.distanceKm);

        const hasLocalSupaAmb =
          supaAmbulances.length > 0 && supaAmbulances[0].distanceKm <= 30;
        this.cachedAmbulances = hasLocalSupaAmb
          ? supaAmbulances
          : getMockAmbulances(userCoord, combinedHosp);
        return;
      }
    }

    this.supabaseConnected = false;
    this.cachedHospitals = getMockHospitals(userCoord, osmHospitals);
    this.cachedAmbulances = getMockAmbulances(userCoord, osmHospitals);
  }

  private async refreshFromCloudAndEmit(): Promise<void> {
    if (!this.config) return;
    const userCoord = this.config.getUserLocation() ?? MAP_CONFIG.DEFAULT_LOCATION;
    await this.hydrateWithSupabaseAndFallback(
      userCoord,
      getCachedOsmHospitals(),
      false
    );
    const now = Date.now();
    this.config.onLastSyncedUpdated?.(now);
    this.config.onTelemetryReceived({
      eventId: `SUPA-RT-${now}`,
      channel: this.supabaseConnected ? 'SUPABASE_REALTIME' : 'SIMULATED_WS',
      timestamp: now,
      ambulances: this.cachedAmbulances,
      hospitals: this.cachedHospitals,
      message: `Supabase Realtime: Data RS & ambulans diperbarui langsung`,
    });
  }

  /**
   * Memproses satu siklus pembaruan data (Online Real-Time vs Graceful Offline Fallback)
   */
  private async processStreamTick(tick: number): Promise<RealtimeTelemetryEvent | null> {
    if (!this.config) return null;

    const realUserCoord = this.config.getUserLocation();
    const userCoord = realUserCoord ?? MAP_CONFIG.DEFAULT_LOCATION;
    const isBrowserOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    const isOffline = this.offlineOverride$.getValue() || isBrowserOffline;

    // Jika GPS nyata baru masuk atau masih jauh dari snapshot lama, jangkarkan ulang ke kota user
    if (realUserCoord && this.shouldReanchorFacilities(realUserCoord)) {
      this.hasAnchoredRealLocation = true;
      this.lastAnchoredCoord = realUserCoord;
      const osm = isOffline ? getCachedOsmHospitals() : [];
      this.cachedHospitals = getMockHospitals(realUserCoord, osm);
      this.cachedAmbulances = getMockAmbulances(realUserCoord, osm);
    }

    if (isOffline) {
      this.updateStatus('OFFLINE_FALLBACK');
      // Pastikan jarak Haversine tetap dihitung lokal secara akurat meski offline
      if (this.cachedAmbulances.length === 0 || this.cachedHospitals.length === 0) {
        const snapshot = await loadFacilitiesSnapshot();
        if (snapshot && (!realUserCoord || snapshot.ambulances.some((a) => calculateHaversineDistance(realUserCoord, a.location) <= 30))) {
          this.cachedAmbulances = snapshot.ambulances;
          this.cachedHospitals = snapshot.hospitals;
        } else {
          this.cachedAmbulances = getMockAmbulances(userCoord);
          this.cachedHospitals = getMockHospitals(userCoord);
        }
      }
      return this.buildOfflineFallbackEvent(
        'Koneksi terputus — Menampilkan cache lokal terenkripsi & kalkulasi Haversine offline'
      );
    }

    // Jika baru pulih dari offline, flush antrean event darurat terlebih dahulu
    if (this.connectionStatus$.getValue() !== 'ONLINE') {
      await this.flushOfflineQueue();
    }

    this.updateStatus('ONLINE');

    // Pindai rumah sakit sekitar via Supabase + Overpass API pada tick awal / berkala
    if (realUserCoord && (tick === 0 || tick % 12 === 0)) {
      const osmHospitals = await scanLiveIndonesiaHospitalsAround(realUserCoord, 15000);
      await this.hydrateWithSupabaseAndFallback(realUserCoord, osmHospitals, false);
    }

    // Evolusi telemetri real-time (atau menerima update dari WebSocket / Supabase)
    const evolved = evolveTelemetrySnapshot(
      this.cachedAmbulances,
      this.cachedHospitals,
      userCoord,
      tick
    );

    this.cachedAmbulances = evolved.ambulances;
    this.cachedHospitals = evolved.hospitals;

    const now = Date.now();
    // Hanya simpan snapshot ke cache persisten bila sudah terjangkar ke GPS nyata
    if (realUserCoord) {
      await saveFacilitiesSnapshot(evolved.ambulances, evolved.hospitals);
    }
    this.config.onLastSyncedUpdated?.(now);

    const activeChannel =
      this.ws && this.ws.readyState === WebSocket.OPEN
        ? 'WEBSOCKET'
        : this.supabaseConnected
        ? 'SUPABASE_REALTIME'
        : 'SIMULATED_WS';

    return {
      eventId: `EVT-${now}-${tick}`,
      channel: activeChannel,
      timestamp: now,
      ambulances: evolved.ambulances,
      hospitals: evolved.hospitals,
      message: evolved.message,
    };
  }

  private buildOfflineFallbackEvent(message: string): RealtimeTelemetryEvent {
    const userCoord = this.config?.getUserLocation() ?? MAP_CONFIG.DEFAULT_LOCATION;
    const ambulances = (
      this.cachedAmbulances.length > 0 ? this.cachedAmbulances : getMockAmbulances(userCoord)
    ).map((amb) => {
      const d = calculateHaversineDistance(userCoord, amb.location);
      return { ...amb, distanceKm: d, estimatedArrivalMinutes: estimateArrivalTime(d) };
    });

    const hospitals = (
      this.cachedHospitals.length > 0 ? this.cachedHospitals : getMockHospitals(userCoord)
    ).map((hosp) => {
      const d = calculateHaversineDistance(userCoord, hosp.location);
      return {
        ...hosp,
        distanceKm: d,
        isInsideGeofence: isInsideGeofence(userCoord, hosp.location, GEOFENCE_RADIUS_KM),
      };
    });

    return {
      eventId: `OFF-EVT-${Date.now()}`,
      channel: 'OFFLINE_CACHE',
      timestamp: Date.now(),
      ambulances,
      hospitals,
      message,
    };
  }

  private connectWebSocket(url: string): void {
    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        if (!this.offlineOverride$.getValue()) {
          this.updateStatus('ONLINE');
          void this.flushOfflineQueue();
        }
      };

      socket.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(String(msg.data)) as Partial<RealtimeTelemetryEvent>;
          if (parsed.ambulances && parsed.hospitals && this.config) {
            this.cachedAmbulances = parsed.ambulances;
            this.cachedHospitals = parsed.hospitals;
            this.config.onTelemetryReceived({
              eventId: parsed.eventId ?? `WS-${Date.now()}`,
              channel: 'WEBSOCKET',
              timestamp: parsed.timestamp ?? Date.now(),
              ambulances: parsed.ambulances,
              hospitals: parsed.hospitals,
              message: parsed.message ?? 'Pembaruan WebSocket diterima',
            });
          }
        } catch {
          // Abaikan payload non-JSON agar stream tidak crash
        }
      };

      socket.onerror = () => {
        this.updateStatus('OFFLINE_FALLBACK');
      };

      socket.onclose = () => {
        if (this.config && !this.offlineOverride$.getValue()) {
          this.updateStatus('RECONNECTING');
        }
      };
    } catch {
      this.updateStatus('OFFLINE_FALLBACK');
    }
  }

  /**
   * Mengubah mode simulasi offline / gangguan jaringan untuk Graceful Offline Fallback
   */
  public async setOfflineSimulation(offline: boolean): Promise<void> {
    this.offlineOverride$.next(offline);
    if (offline) {
      this.updateStatus('OFFLINE_FALLBACK');
      const evt = this.buildOfflineFallbackEvent(
        'Mode Offline Aktif — Menggunakan snapshot lokal & antrean sinkronisasi'
      );
      this.config?.onTelemetryReceived(evt);
    } else {
      this.updateStatus('RECONNECTING');
      await this.flushOfflineQueue();
      const evt = await this.processStreamTick(this.tickCounter + 1);
      if (evt) {
        this.config?.onTelemetryReceived(evt);
      }
    }
  }

  /**
   * Menangani transisi foreground / background (Background Task Processing)
   */
  public async handleAppStateChange(nextState: AppLifecycleState): Promise<void> {
    this.lifecycleState$.next(nextState);

    if (nextState === 'background') {
      // Simpan snapshot terakhir sebelum app masuk background
      if (this.cachedAmbulances.length > 0 || this.cachedHospitals.length > 0) {
        await saveFacilitiesSnapshot(this.cachedAmbulances, this.cachedHospitals);
      }
    } else if (nextState === 'active' && !this.offlineOverride$.getValue()) {
      // Saat kembali ke foreground, segera flush antrean offline & resync
      await this.flushOfflineQueue();
      const evt = await this.processStreamTick(this.tickCounter + 1);
      if (evt) {
        this.config?.onTelemetryReceived(evt);
      }
    }
  }

  /**
   * Mengirim event darurat atau mengantrekannya ke Outbox Offline jika koneksi terputus
   */
  public async dispatchEmergencyEvent(
    type: OfflineQueuedEvent['type'],
    payload: Record<string, unknown>
  ): Promise<{ delivered: boolean; queued: boolean; eventId: string }> {
    const isOffline =
      this.offlineOverride$.getValue() ||
      this.connectionStatus$.getValue() === 'OFFLINE_FALLBACK' ||
      (typeof navigator !== 'undefined' && navigator.onLine === false);

    if (isOffline) {
      const queuedEvent = createOfflineEvent(type, payload);
      this.offlineQueue = [...this.offlineQueue, queuedEvent];
      await saveOfflineOutbox(this.offlineQueue);
      this.config?.onQueueUpdated(this.offlineQueue);
      return { delivered: false, queued: true, eventId: queuedEvent.id };
    }

    const eventId = `LIVE-${Date.now()}`;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload, timestamp: Date.now() }));
    }

    if (isSupabaseConfigured()) {
      await submitSosDispatchToSupabase(eventId, type, payload);
    }

    const now = Date.now();
    this.config?.onLastSyncedUpdated?.(now);
    return { delivered: true, queued: false, eventId };
  }

  /**
   * Mengirim ulang seluruh event yang tertunda saat koneksi pulih
   */
  public async flushOfflineQueue(): Promise<number> {
    if (this.offlineQueue.length === 0) return 0;
    if (this.offlineOverride$.getValue()) return 0;

    const count = this.offlineQueue.length;
    for (const item of this.offlineQueue) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(item));
      }
      if (isSupabaseConfigured()) {
        await submitSosDispatchToSupabase(item.id, item.type, item.payload);
      }
    }

    this.offlineQueue = [];
    await saveOfflineOutbox([]);
    this.config?.onQueueUpdated([]);
    this.config?.onLastSyncedUpdated?.(Date.now());
    return count;
  }

  private updateStatus(status: RealtimeConnectionStatus): void {
    if (this.connectionStatus$.getValue() !== status) {
      this.connectionStatus$.next(status);
      this.config?.onConnectionChanged(status);
    }
  }

  public getStatus(): RealtimeConnectionStatus {
    return this.connectionStatus$.getValue();
  }

  public stop(): void {
    if (this.streamSub) {
      this.streamSub.unsubscribe();
      this.streamSub = null;
    }
    if (this.supabaseUnsubscribe) {
      this.supabaseUnsubscribe();
      this.supabaseUnsubscribe = null;
    }
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.lastAnchoredCoord = null;
    this.hasAnchoredRealLocation = false;
  }
}

export const realtimeStreamManager = new RealtimeEmergencyStreamManager();
