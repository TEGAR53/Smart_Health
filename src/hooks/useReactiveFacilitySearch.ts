// ============================================================
// src/hooks/useReactiveFacilitySearch.ts
// Custom Hook — RxJS Reactive Search & Filter Pipeline
// Milestone 3: Deliverable #1
//
// Menghubungkan input pencarian pengguna & filter kategori dengan
// pipeline RxJS (debounceTime, distinctUntilChanged, switchMap)
// dengan cleanup otomatis saat unmount.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import { BehaviorSubject } from 'rxjs';
import {
  useAppStore,
  selectNearbyAmbulances,
  selectNearbyHospitals,
  selectConnectionStatus,
  selectSearchQuery,
  selectActiveFilter,
} from '../store/locationStore';
import {
  createFacilitySearchPipeline,
  filterFacilitiesSync,
} from '../services/reactiveSearchPipeline';
import {
  AmbulanceUnit,
  FacilityFilterType,
  Hospital,
  SearchQueryPayload,
} from '../types';

export interface ReactiveSearchHookResult {
  query: string;
  filter: FacilityFilterType;
  setQuery: (text: string) => void;
  setFilter: (filter: FacilityFilterType) => void;
  filteredAmbulances: AmbulanceUnit[];
  filteredHospitals: Hospital[];
  totalMatches: number;
  isSearching: boolean;
  dataSource: 'REALTIME_STREAM' | 'OFFLINE_CACHE';
}

/**
 * useReactiveFacilitySearch
 *
 * Menggunakan RxJS BehaviorSubject + debounceTime(300) + distinctUntilChanged + switchMap
 * untuk memfilter daftar ambulans & rumah sakit secara reaktif dan efisien.
 */
export const useReactiveFacilitySearch = (
  debounceMs: number = 250
): ReactiveSearchHookResult => {
  const nearbyAmbulances = useAppStore(selectNearbyAmbulances);
  const nearbyHospitals = useAppStore(selectNearbyHospitals);
  const connectionStatus = useAppStore(selectConnectionStatus);
  const query = useAppStore(selectSearchQuery);
  const filter = useAppStore(selectActiveFilter);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setActiveFilter = useAppStore((s) => s.setActiveFilter);

  const isOffline = connectionStatus === 'OFFLINE_FALLBACK';

  const [filteredAmbulances, setFilteredAmbulances] = useState<AmbulanceUnit[]>(nearbyAmbulances);
  const [filteredHospitals, setFilteredHospitals] = useState<Hospital[]>(nearbyHospitals);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [dataSource, setDataSource] = useState<'REALTIME_STREAM' | 'OFFLINE_CACHE'>(
    isOffline ? 'OFFLINE_CACHE' : 'REALTIME_STREAM'
  );

  // Ref agar getDataSource selalu membaca snapshot data terbaru tanpa restart pipeline
  const latestDataRef = useRef({
    ambulances: nearbyAmbulances,
    hospitals: nearbyHospitals,
    isOffline,
  });

  latestDataRef.current = {
    ambulances: nearbyAmbulances,
    hospitals: nearbyHospitals,
    isOffline,
  };

  // BehaviorSubject menyimpan input query + filter terbaru
  const inputSubjectRef = useRef<BehaviorSubject<SearchQueryPayload> | null>(null);
  if (!inputSubjectRef.current) {
    inputSubjectRef.current = new BehaviorSubject<SearchQueryPayload>({
      query,
      filter,
    });
  }

  // Subscribe ke RxJS pipeline sekali saat mount, cleanup & complete otomatis saat unmount
  useEffect(() => {
    const input$ = inputSubjectRef.current!;

    const subscription = createFacilitySearchPipeline(input$, {
      debounceMs,
      simulatedLatencyMs: 25,
      getDataSource: () => latestDataRef.current,
    }).subscribe((result) => {
      setFilteredAmbulances(result.ambulances);
      setFilteredHospitals(result.hospitals);
      setDataSource(result.source);
      setIsSearching(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [debounceMs]);

  useEffect(() => {
    return () => {
      inputSubjectRef.current?.complete();
    };
  }, []);

  // Emit ulang ke RxJS subject saat query atau filter berubah
  useEffect(() => {
    setIsSearching(true);
    inputSubjectRef.current?.next({ query, filter });
  }, [query, filter]);

  // Sinkronkan hasil tampilan jika stream real-time memperbarui posisi/bed faskes
  useEffect(() => {
    const synced = filterFacilitiesSync(query, filter, {
      ambulances: nearbyAmbulances,
      hospitals: nearbyHospitals,
      isOffline,
    });
    setFilteredAmbulances(synced.ambulances);
    setFilteredHospitals(synced.hospitals);
    setDataSource(synced.source);
  }, [nearbyAmbulances, nearbyHospitals, isOffline]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(
    () => ({
      query,
      filter,
      setQuery: setSearchQuery,
      setFilter: setActiveFilter,
      filteredAmbulances,
      filteredHospitals,
      totalMatches: filteredAmbulances.length + filteredHospitals.length,
      isSearching,
      dataSource,
    }),
    [
      dataSource,
      filter,
      filteredAmbulances,
      filteredHospitals,
      isSearching,
      query,
      setActiveFilter,
      setSearchQuery,
    ]
  );
};

export default useReactiveFacilitySearch;
