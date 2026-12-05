import {
  AmbulanceUnit,
  Hospital,
  OfflineQueuedEvent,
} from '../types';
import { secureGetItem, secureSetItem } from './secureStorage';

const CACHE_KEYS = {
  FACILITIES_SNAPSHOT: 'smarthealth_m3_facilities_snapshot_v1',
  OFFLINE_OUTBOX_QUEUE: 'smarthealth_m3_offline_outbox_v1',
} as const;

export interface CachedFacilitiesSnapshot {
  ambulances: AmbulanceUnit[];
  hospitals: Hospital[];
  cachedAt: number;
}

export async function saveFacilitiesSnapshot(
  ambulances: AmbulanceUnit[],
  hospitals: Hospital[]
): Promise<boolean> {
  const payload: CachedFacilitiesSnapshot = {
    ambulances,
    hospitals,
    cachedAt: Date.now(),
  };
  return secureSetItem(CACHE_KEYS.FACILITIES_SNAPSHOT, JSON.stringify(payload));
}

export async function loadFacilitiesSnapshot(): Promise<CachedFacilitiesSnapshot | null> {
  const raw = await secureGetItem(CACHE_KEYS.FACILITIES_SNAPSHOT);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as CachedFacilitiesSnapshot;
    if (Array.isArray(parsed.ambulances) && Array.isArray(parsed.hospitals)) {
      return parsed;
    }
    return null;
  } catch (error) {
    console.error('[OfflineCache] Gagal parse snapshot faskes:', error);
    return null;
  }
}

export async function saveOfflineOutbox(events: OfflineQueuedEvent[]): Promise<boolean> {
  return secureSetItem(CACHE_KEYS.OFFLINE_OUTBOX_QUEUE, JSON.stringify(events));
}

export async function loadOfflineOutbox(): Promise<OfflineQueuedEvent[]> {
  const raw = await secureGetItem(CACHE_KEYS.OFFLINE_OUTBOX_QUEUE);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as OfflineQueuedEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('[OfflineCache] Gagal parse antrean outbox:', error);
    return [];
  }
}

export function createOfflineEvent(
  type: OfflineQueuedEvent['type'],
  payload: Record<string, unknown>
): OfflineQueuedEvent {
  return {
    id: `OFF-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    type,
    payload,
    createdAt: Date.now(),
    retryCount: 0,
  };
}
