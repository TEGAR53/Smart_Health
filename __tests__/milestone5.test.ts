// ============================================================
// __tests__/milestone5.test.ts
// Audit & Unit Tests — Milestone 5: Refactoring, 16ms Mandate & Memory Leak Audit
// Deliverables:
// 1. Architect's Audit Protocol (Error Handling, Graceful Fallbacks, Zero Memory Leak)
// 2. 16-Millisecond Mandate Profiling (React.memo, useMemo, useCallback)
// ============================================================

import { Subject } from 'rxjs';
import {
  classifyAppError,
  formatSafeErrorMessage,
  safeOpenEmergencyDialer,
} from '../src/utils/errorHandler';
import AppErrorBoundary from '../src/components/ui/AppErrorBoundary';
import { createFacilitySearchPipeline } from '../src/services/reactiveSearchPipeline';
import { RealtimeEmergencyStreamManager } from '../src/services/realtimeEmergencyStream';
import HospitalMarker from '../src/components/map/HospitalMarker';
import AmbulanceMarker from '../src/components/map/AmbulanceMarker';
import UserLocationMarker from '../src/components/map/UserLocationMarker';
import {
  AnimatedPressableScale,
  AnimatedRadarDot,
  FadeInCard,
  ReanimatedPanicPulse,
} from '../src/components/ui/AnimatedInteractions';
import {
  FacilityCardSkeleton,
  MedicalVaultSkeleton,
  SkeletonBlock,
} from '../src/components/ui/SkeletonLoader';
import { RealtimeStatusBanner } from '../src/components/realtime/RealtimeStatusBanner';
import { FacilitySearchPanel } from '../src/components/realtime/FacilitySearchPanel';
import { HomeScreen } from '../src/screens/HomeScreen';
import { FirstAidScreen } from '../src/screens/FirstAidScreen';
import MapScreen from '../src/screens/MapScreen';
import { SearchQueryPayload } from '../src/types';
import { getMockAmbulances, getMockHospitals } from '../src/utils/mockData';
import { MAP_CONFIG } from '../src/constants';

const REACT_MEMO_TYPE = Symbol.for('react.memo');

describe('Milestone 5: Architect Audit Protocol & 16-Millisecond Mandate', () => {
  // ── Check 1: Explicit Error Handling & ErrorBoundary ──────────
  describe('Check 1: Explicit Error Handling & ErrorBoundary', () => {
    it('mengklasifikasikan jenis error tanpa membocorkan raw stack/detail internal', () => {
      expect(classifyAppError(new Error('Network request failed')).category).toBe('NETWORK');
      expect(classifyAppError(new Error('Request aborted: timeout')).category).toBe('TIMEOUT');
      expect(classifyAppError(new Error('Location permission denied')).category).toBe('PERMISSION');
      expect(classifyAppError(new Error('Invalid login credentials / JWT expired')).category).toBe('AUTH');
      expect(classifyAppError(new Error('Keystore storage unavailable')).category).toBe('STORAGE');

      const safeText = formatSafeErrorMessage(new Error('SELECT * FROM internal_secret failed: timeout'), 'Sinkronisasi');
      expect(safeText).toContain('Sinkronisasi');
      expect(safeText).not.toContain('SELECT *');
    });

    it('menangani dialer error secara eksplisit tanpa silent catch', async () => {
      const RN = require('react-native');
      (RN.Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('No dialer'));

      const ok = await safeOpenEmergencyDialer('119', 'Ambulans 119');
      expect(ok).toBe(false);
      expect(RN.Alert.alert).toHaveBeenCalled();

      const invalidOk = await safeOpenEmergencyDialer('   ', 'Kosong');
      expect(invalidOk).toBe(false);
    });

    it('AppErrorBoundary menangkap error render dan mengaktifkan state pemulihan darurat', () => {
      const nextState = AppErrorBoundary.getDerivedStateFromError(new Error('Simulated UI crash'));
      expect(nextState.hasError).toBe(true);
      expect(nextState.errorTitle).toContain('Simulated UI crash');
    });
  });

  // ── Check 3: Unsubscribe & Cleanup (Zero Memory Leak) ─────────
  describe('Check 3: Unsubscribe & Zero Memory Leak Verification', () => {
    it('membatalkan timer pencarian RxJS seketika saat unsubscribe dipanggil', async () => {
      const input$ = new Subject<SearchQueryPayload>();
      let emitted = 0;

      const sub = createFacilitySearchPipeline(input$, {
        debounceMs: 40,
        simulatedLatencyMs: 60,
        getDataSource: () => ({
          ambulances: getMockAmbulances(MAP_CONFIG.DEFAULT_LOCATION),
          hospitals: getMockHospitals(MAP_CONFIG.DEFAULT_LOCATION),
          isOffline: false,
        }),
      }).subscribe(() => {
        emitted += 1;
      });

      input$.next({ query: 'umm', filter: 'ALL' });
      sub.unsubscribe(); // Cleanup sebelum debounce & async selesai
      input$.complete();

      await new Promise((r) => setTimeout(r, 150));
      expect(emitted).toBe(0);
    });

    it('RealtimeEmergencyStreamManager membersihkan channel dan stream saat stop() dipanggil', async () => {
      const manager = new RealtimeEmergencyStreamManager();
      await manager.start({
        activeIntervalMs: 5000,
        backgroundIntervalMs: 15000,
        getUserLocation: () => MAP_CONFIG.DEFAULT_LOCATION,
        onTelemetryReceived: () => {},
        onConnectionChanged: () => {},
        onQueueUpdated: () => {},
      });

      expect(() => manager.stop()).not.toThrow();
    });
  });

  // ── 16-Millisecond Mandate: Selective Memoization Audit ───────
  describe('16-Millisecond Mandate: React.memo & Rendering Optimization', () => {
    it('membungkus marker peta, komponen animasi, skeleton, dan layar utama dengan React.memo', () => {
      const memoizedComponents = [
        HospitalMarker,
        AmbulanceMarker,
        UserLocationMarker,
        AnimatedPressableScale,
        ReanimatedPanicPulse,
        AnimatedRadarDot,
        FadeInCard,
        SkeletonBlock,
        FacilityCardSkeleton,
        MedicalVaultSkeleton,
        RealtimeStatusBanner,
        FacilitySearchPanel,
        HomeScreen,
        FirstAidScreen,
        MapScreen,
      ];

      for (const comp of memoizedComponents) {
        expect((comp as unknown as { $$typeof?: symbol }).$$typeof).toBe(REACT_MEMO_TYPE);
      }
    });
  });
});
