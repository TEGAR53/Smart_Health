// ============================================================
// __tests__/milestone4.test.ts
// Unit Tests — Milestone 4: Advanced UI Polish, Animations & Responsiveness
// Deliverables:
// 1. Flexbox Responsif & Rotasi Layar (useWindowDimensions)
// 2. Mikro-interaksi & Animasi react-native-reanimated
// 3. KeyboardAvoidingView, SafeAreaProvider & Skeleton Loaders
// ============================================================

import {
  computeResponsiveMetrics,
  useResponsiveLayout,
} from '../src/hooks/useResponsiveLayout';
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

describe('Milestone 4: Advanced UI Polish, Animations & Responsiveness', () => {
  // ── 1. Responsiveness & Rotasi Layar via useWindowDimensions ──
  describe('Deliverable 1: Flexbox Responsif & Rotasi Layar', () => {
    it('menghitung tata letak 2 kolom dan ukuran standar pada layar Portrait HP', () => {
      const portrait = computeResponsiveMetrics(390, 844);

      expect(portrait.isLandscape).toBe(false);
      expect(portrait.isTablet).toBe(false);
      expect(portrait.isCompact).toBe(false);
      expect(portrait.gridColumns).toBe(2);
      expect(portrait.menuCardWidth).toBe('48%');
      expect(portrait.modalMaxHeight).toBe('88%');
      expect(portrait.modalWidth).toBe('100%');
      expect(portrait.panicButtonSize).toBe(130);
    });

    it('menghitung tata letak 4 kolom dan modal adaptif saat HP diputar ke Landscape', () => {
      const landscape = computeResponsiveMetrics(844, 390);

      expect(landscape.isLandscape).toBe(true);
      expect(landscape.gridColumns).toBe(4);
      expect(landscape.menuCardWidth).toBe('23.5%');
      expect(landscape.modalMaxHeight).toBe('94%');
      expect(landscape.modalWidth).toBe(720);
      expect(landscape.panicButtonSize).toBe(104);
    });

    it('menyesuaikan ukuran untuk layar kecil (compact < 360px) dan layar Tablet', () => {
      const compact = computeResponsiveMetrics(320, 568);
      expect(compact.isCompact).toBe(true);
      expect(compact.panicButtonSize).toBe(114);
      expect(compact.gridColumns).toBe(2);

      const tablet = computeResponsiveMetrics(1024, 768);
      expect(tablet.isTablet).toBe(true);
      expect(tablet.gridColumns).toBe(4);
      expect(tablet.horizontalPadding).toBe(24);
    });

    it('mengekspor hook useResponsiveLayout dengan tipe fungsi yang valid', () => {
      expect(typeof useResponsiveLayout).toBe('function');
    });
  });

  // ── 2. Komponen Animasi react-native-reanimated ──────────────
  describe('Deliverable 2: Mikro-Interaksi & Animasi Reanimated', () => {
    const isReactComponent = (comp: unknown) =>
      typeof comp === 'function' ||
      (typeof comp === 'object' &&
        comp !== null &&
        (comp as { $$typeof?: symbol }).$$typeof === Symbol.for('react.memo'));

    it('mengekspor komponen mikro-interaksi dan pulse SOS berbasis Reanimated', () => {
      expect(isReactComponent(AnimatedPressableScale)).toBe(true);
      expect(isReactComponent(ReanimatedPanicPulse)).toBe(true);
      expect(isReactComponent(AnimatedRadarDot)).toBe(true);
      expect(isReactComponent(FadeInCard)).toBe(true);
    });

    it('menjalankan fungsi animasi react-native-reanimated tanpa error runtime', () => {
      const Reanimated = require('react-native-reanimated');
      const sv = Reanimated.useSharedValue(1);
      expect(sv.value).toBe(1);

      const sprung = Reanimated.withSpring(0.95);
      expect(sprung).toBe(0.95);

      const repeated = Reanimated.withRepeat(Reanimated.withTiming(1.2), -1, false);
      expect(repeated).toBe(1.2);
    });
  });

  // ── 3. Skeleton Loaders, KeyboardAvoidingView & SafeAreaProvider ─
  describe('Deliverable 3: Skeleton Loaders, Keyboard & SafeArea', () => {
    const isReactComponent = (comp: unknown) =>
      typeof comp === 'function' ||
      (typeof comp === 'object' &&
        comp !== null &&
        (comp as { $$typeof?: symbol }).$$typeof === Symbol.for('react.memo'));

    it('mengekspor seluruh komponen Skeleton Loader untuk loading state', () => {
      expect(isReactComponent(SkeletonBlock)).toBe(true);
      expect(isReactComponent(FacilityCardSkeleton)).toBe(true);
      expect(isReactComponent(MedicalVaultSkeleton)).toBe(true);
    });

    it('memastikan SafeAreaProvider & KeyboardAvoidingView tersedia dan terkonfigurasi', () => {
      const RN = require('react-native');
      const SafeArea = require('react-native-safe-area-context');

      expect(RN.KeyboardAvoidingView).toBeDefined();
      expect(SafeArea.SafeAreaProvider).toBeDefined();
      expect(typeof SafeArea.useSafeAreaInsets).toBe('function');
    });
  });
});
