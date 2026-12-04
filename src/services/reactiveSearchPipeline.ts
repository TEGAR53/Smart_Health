// ============================================================
// src/services/reactiveSearchPipeline.ts
// RxJS Reactive Search & Filter Pipeline
// Milestone 3: Deliverable #1
//
// Menggunakan operator RxJS tingkat lanjut:
// - debounceTime: menunda eksekusi saat user masih mengetik
// - distinctUntilChanged: menghindari pemrosesan query/filter identik berulang
// - switchMap: membatalkan request pencarian lama secara otomatis jika input baru masuk
// - catchError: menjaga stream tetap hidup meski terjadi error tak terduga
// ============================================================

import { Observable, of } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  switchMap,
} from 'rxjs/operators';
import {
  AmbulanceUnit,
  FacilityFilterType,
  FacilitySearchResult,
  Hospital,
  SearchQueryPayload,
} from '../types';

export interface SearchDataSource {
  ambulances: AmbulanceUnit[];
  hospitals: Hospital[];
  isOffline: boolean;
}

export interface SearchPipelineOptions {
  debounceMs?: number;
  simulatedLatencyMs?: number;
  getDataSource: () => SearchDataSource;
}

/**
 * Melakukan penyaringan sinkron terhadap daftar ambulans & rumah sakit
 * berdasarkan kata kunci pencarian dan filter kategori.
 */
export function filterFacilitiesSync(
  normalizedQuery: string,
  filter: FacilityFilterType,
  source: SearchDataSource
): FacilitySearchResult {
  const q = normalizedQuery.trim().toLowerCase();

  let filteredAmbulances = source.ambulances.filter((amb) => {
    if (!q) return true;
    return (
      amb.hospitalName.toLowerCase().includes(q) ||
      amb.plateNumber.toLowerCase().includes(q) ||
      amb.driverName.toLowerCase().includes(q) ||
      amb.status.toLowerCase().includes(q)
    );
  });

  let filteredHospitals = source.hospitals.filter((hosp) => {
    if (!q) return true;
    return (
      hosp.name.toLowerCase().includes(q) ||
      (hosp.shortName?.toLowerCase().includes(q) ?? false) ||
      hosp.address.toLowerCase().includes(q) ||
      (hosp.city?.toLowerCase().includes(q) ?? false) ||
      (hosp.province?.toLowerCase().includes(q) ?? false) ||
      (hosp.hasICU && 'icu'.includes(q)) ||
      (hosp.hasTraumaCenter && 'trauma'.includes(q))
    );
  });

  // Terapkan filter kategori spesifik
  switch (filter) {
    case 'AVAILABLE_AMBULANCE':
      filteredAmbulances = filteredAmbulances.filter((a) => a.status === 'AVAILABLE');
      break;
    case 'ICU_ONLY':
      filteredHospitals = filteredHospitals.filter((h) => h.hasICU);
      break;
    case 'TRAUMA_ONLY':
      filteredHospitals = filteredHospitals.filter((h) => h.hasTraumaCenter);
      break;
    case 'GEOFENCE_ONLY':
      filteredHospitals = filteredHospitals.filter((h) => h.isInsideGeofence);
      break;
    case 'ALL':
    default:
      break;
  }

  return {
    query: normalizedQuery,
    filter,
    ambulances: filteredAmbulances,
    hospitals: filteredHospitals,
    totalMatches: filteredAmbulances.length + filteredHospitals.length,
    source: source.isOffline ? 'OFFLINE_CACHE' : 'REALTIME_STREAM',
    processedAt: Date.now(),
  };
}

/**
 * Membungkus pencarian asinkron ke dalam Observable yang dapat dibatalkan (cancellable)
 * oleh operator `switchMap` ketika pengguna mengetik query baru.
 */
export function searchFacilitiesAsync$(
  normalizedQuery: string,
  filter: FacilityFilterType,
  getDataSource: () => SearchDataSource,
  delayMs: number = 30
): Observable<FacilitySearchResult> {
  return new Observable<FacilitySearchResult>((subscriber) => {
    const timer = setTimeout(() => {
      try {
        const snapshot = getDataSource();
        const result = filterFacilitiesSync(normalizedQuery, filter, snapshot);
        subscriber.next(result);
        subscriber.complete();
      } catch (err) {
        subscriber.error(err);
      }
    }, delayMs);

    // Teardown logic: dijalankan otomatis oleh switchMap saat query baru masuk
    return () => {
      clearTimeout(timer);
    };
  });
}

/**
 * Membangun RxJS Pipeline lengkap untuk fitur pencarian & filter fasilitas darurat:
 * input$ -> map(trim/lowercase) -> debounceTime -> distinctUntilChanged -> switchMap -> catchError
 */
export function createFacilitySearchPipeline(
  input$: Observable<SearchQueryPayload>,
  options: SearchPipelineOptions
): Observable<FacilitySearchResult> {
  const {
    debounceMs = 300,
    simulatedLatencyMs = 30,
    getDataSource,
  } = options;

  return input$.pipe(
    map((payload) => ({
      query: payload.query.trim().toLowerCase(),
      filter: payload.filter,
    })),
    debounceTime(debounceMs),
    distinctUntilChanged(
      (prev, curr) => prev.query === curr.query && prev.filter === curr.filter
    ),
    switchMap(({ query, filter }) =>
      searchFacilitiesAsync$(query, filter, getDataSource, simulatedLatencyMs).pipe(
        catchError(() => {
          // Graceful fallback jika terjadi kesalahan saat pencarian asinkron
          const fallbackSource = getDataSource();
          return of(filterFacilitiesSync(query, filter, { ...fallbackSource, isOffline: true }));
        })
      )
    )
  );
}
