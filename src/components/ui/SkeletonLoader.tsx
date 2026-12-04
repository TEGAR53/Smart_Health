// ============================================================
// src/components/ui/SkeletonLoader.tsx
// Skeleton Loader Beranimasi (react-native-reanimated)
// Milestone 4: Deliverable #3
//
// Menyediakan placeholder shimmer/pulse pada kondisi loading awal
// untuk kartu faskes, form rekam medis, dan panduan P3K.
// ============================================================

import React, { memo, useEffect, useMemo } from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useAppStore, selectThemeMode } from '../../store/locationStore';
import { DARK_THEME, LIGHT_THEME } from '../../constants';

interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBlock: React.FC<SkeletonBlockProps> = memo(({
  width = '100%',
  height,
  borderRadius = 8,
  style,
}) => {
  const themeMode = useAppStore(selectThemeMode);
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.45, { duration: 700, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(pulse);
    };
  }, [pulse]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  const baseBg = themeMode === 'dark' ? '#334155' : '#E2E8F0';

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: baseBg,
        },
        animatedStyle,
        style,
      ]}
    />
  );
});

SkeletonBlock.displayName = 'SkeletonBlock';

/**
 * Skeleton placeholder untuk kartu RS/Ambulans saat stream/GPS awal dimuat
 */
export const FacilityCardSkeleton: React.FC<{ count?: number }> = memo(({ count = 2 }) => {
  const themeMode = useAppStore(selectThemeMode);
  const colors = useMemo(() => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME), [themeMode]);

  return (
    <View style={styles.listGap}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={`skel-fac-${idx}`}
          style={[
            styles.card,
            { backgroundColor: colors.surfaceCard, borderColor: colors.border },
          ]}
        >
          <SkeletonBlock width={44} height={44} borderRadius={12} />
          <View style={styles.cardBody}>
            <View style={styles.rowBetween}>
              <SkeletonBlock width="60%" height={14} />
              <SkeletonBlock width={54} height={14} />
            </View>
            <SkeletonBlock width="85%" height={11} style={styles.mt8} />
            <View style={[styles.rowBetween, styles.mt10]}>
              <SkeletonBlock width="45%" height={11} />
              <SkeletonBlock width={68} height={16} borderRadius={6} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
});

FacilityCardSkeleton.displayName = 'FacilityCardSkeleton';

/**
 * Skeleton placeholder untuk modal Rekam Medis saat dekripsi / cloud restore berlangsung
 */
export const MedicalVaultSkeleton: React.FC = memo(() => {
  const themeMode = useAppStore(selectThemeMode);
  const colors = useMemo(() => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME), [themeMode]);

  return (
    <View style={styles.vaultContainer}>
      <SkeletonBlock width="100%" height={42} borderRadius={10} />
      {[1, 2, 3].map((item) => (
        <View
          key={`skel-field-${item}`}
          style={[
            styles.fieldBox,
            { backgroundColor: colors.surfaceCard, borderColor: colors.border },
          ]}
        >
          <SkeletonBlock width="42%" height={12} />
          <SkeletonBlock width="100%" height={36} borderRadius={8} style={styles.mt8} />
        </View>
      ))}
      <SkeletonBlock width="100%" height={46} borderRadius={10} style={styles.mt8} />
    </View>
  );
});

MedicalVaultSkeleton.displayName = 'MedicalVaultSkeleton';

const styles = StyleSheet.create({
  listGap: {
    gap: 12,
    marginBottom: 12,
  },
  card: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 12,
    alignItems: 'center',
  },
  cardBody: {
    flex: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mt8: {
    marginTop: 8,
  },
  mt10: {
    marginTop: 10,
  },
  vaultContainer: {
    gap: 12,
    paddingVertical: 6,
  },
  fieldBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
});

export default SkeletonBlock;
