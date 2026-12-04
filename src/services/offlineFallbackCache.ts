// ============================================================
// src/services/offlineFallbackCache.ts
// Modul Cache & Antrean Outbox Offline (Graceful Offline Fallbacks)
// Milestone 3: Deliverable #3
//
// Menyimpan snapshot faskes terakhir dan antrean event darurat
// ke storage terenkripsi saat koneksi terputus, lalu melakukan
// sinkronisasi otomatis ketika koneksi kembali pulih.
// ============================================================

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

/**
 * Menyimpan snapshot ambulans & rumah sakit terbaru sebagai cadangan offline.
 */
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

/**
 * Memuat snapshot faskes terakhir saat koneksi terputus (Graceful Offline Fallback).
 */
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

/**
 * Menyimpan antrean event darurat offline agar tidak hilang saat jaringan mati.
 */
export async function saveOfflineOutbox(events: OfflineQueuedEvent[]): Promise<boolean> {
  return secureSetItem(CACHE_KEYS.OFFLINE_OUTBOX_QUEUE, JSON.stringify(events));
}

/**
 * Membaca antrean event darurat yang tertunda dari storage lokal.
 */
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

/**
 * Membuat objek event terstruktur untuk diantrekan ke offline outbox.
 */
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
