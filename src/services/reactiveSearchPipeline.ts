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

    return () => {
      clearTimeout(timer);
    };
  });
}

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
          const fallbackSource = getDataSource();
          return of(filterFacilitiesSync(query, filter, { ...fallbackSource, isOffline: true }));
        })
      )
    )
  );
}
