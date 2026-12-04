// ============================================================
// src/components/ui/AnimatedInteractions.tsx
// Komponen Mikro-Interaksi & Animasi Performa Tinggi (react-native-reanimated)
// Milestone 4: Deliverable #2
//
// Seluruh animasi berjalan langsung di UI Thread via SharedValues & Worklets
// untuk menjaga target 60 FPS tanpa membebani JS Thread.
// ============================================================

import React, { memo, useEffect, useMemo } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

function flattenViewStyle(style: StyleProp<ViewStyle>): ViewStyle {
  if (!style) return {};
  if (Array.isArray(style)) {
    return style.reduce<ViewStyle>(
      (acc, item) => ({ ...acc, ...flattenViewStyle(item as StyleProp<ViewStyle>) }),
      {}
    );
  }
  return style as ViewStyle;
}

interface AnimatedPressableScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link' | 'none';
}

/**
 * Kartu / Tombol dengan efek spring scale halus saat ditekan (mikro-interaksi).
 */
export const AnimatedPressableScale: React.FC<AnimatedPressableScaleProps> = memo(({
  children,
  onPress,
  style,
  scaleTo = 0.96,
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
}) => {
  const scale = useSharedValue(1);

  useEffect(() => {
    return () => {
      cancelAnimation(scale);
    };
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const { outerStyle, innerVisualStyle, innerFillStyle } = useMemo(() => {
    const flat = flattenViewStyle(style);
    const {
      flex,
      flexGrow,
      flexShrink,
      flexBasis,
      width,
      height,
      minWidth,
      maxWidth,
      alignSelf,
      margin,
      marginTop,
      marginBottom,
      marginLeft,
      marginRight,
      marginHorizontal,
      marginVertical,
      ...restVisual
    } = flat;

    const outer: ViewStyle = {
      ...(flex !== undefined ? { flex } : {}),
      ...(flexGrow !== undefined ? { flexGrow } : {}),
      ...(flexShrink !== undefined ? { flexShrink } : {}),
      ...(flexBasis !== undefined ? { flexBasis } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      ...(minWidth !== undefined ? { minWidth } : {}),
      ...(maxWidth !== undefined ? { maxWidth } : {}),
      ...(alignSelf !== undefined ? { alignSelf } : {}),
      ...(margin !== undefined ? { margin } : {}),
      ...(marginTop !== undefined ? { marginTop } : {}),
      ...(marginBottom !== undefined ? { marginBottom } : {}),
      ...(marginLeft !== undefined ? { marginLeft } : {}),
      ...(marginRight !== undefined ? { marginRight } : {}),
      ...(marginHorizontal !== undefined ? { marginHorizontal } : {}),
      ...(marginVertical !== undefined ? { marginVertical } : {}),
    };

    const fill: ViewStyle = {
      ...(width !== undefined || flex !== undefined ? { width: '100%' } : {}),
      ...(height !== undefined ? { height: '100%' } : {}),
    };

    return { outerStyle: outer, innerVisualStyle: restVisual, innerFillStyle: fill };
  }, [style]);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      onPressIn={() => {
        scale.value = withSpring(scaleTo, { damping: 15, stiffness: 280 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 14, stiffness: 240 });
      }}
      style={outerStyle}
    >
      <Animated.View style={[innerVisualStyle, innerFillStyle, animatedStyle]}>
        {children}
      </Animated.View>
    </Pressable>
  );
});

AnimatedPressableScale.displayName = 'AnimatedPressableScale';

interface ReanimatedPanicPulseProps {
  active: boolean;
  color: string;
  size: number;
  children: React.ReactNode;
}

/**
 * Halo pulse darurat berbasis Reanimated di sekitar tombol SOS Panic.
 * Saat aktif memancarkan gelombang cepat; saat standby bernapas halus.
 */
export const ReanimatedPanicPulse: React.FC<ReanimatedPanicPulseProps> = memo(({
  active,
  color,
  size,
  children,
}) => {
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0.35);

  useEffect(() => {
    if (active) {
      ringScale.value = withRepeat(
        withSequence(
          withTiming(1.26, { duration: 550, easing: Easing.out(Easing.ease) }),
          withTiming(1, { duration: 550, easing: Easing.in(Easing.ease) })
        ),
        -1,
        false
      );
      ringOpacity.value = withRepeat(
        withSequence(
          withTiming(0.05, { duration: 550 }),
          withTiming(0.5, { duration: 550 })
        ),
        -1,
        false
      );
    } else {
      ringScale.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      ringOpacity.value = 0.22;
    }

    return () => {
      cancelAnimation(ringScale);
      cancelAnimation(ringOpacity);
    };
  }, [active, ringOpacity, ringScale]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));

  return (
    <View style={[styles.pulseWrapper, { width: size + 26, height: size + 26 }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pulseHalo,
          {
            width: size + 14,
            height: size + 14,
            borderRadius: (size + 14) / 2,
            backgroundColor: color,
          },
          haloStyle,
        ]}
      />
      {children}
    </View>
  );
});

ReanimatedPanicPulse.displayName = 'ReanimatedPanicPulse';

interface AnimatedRadarDotProps {
  color: string;
}

/**
 * Titik indikator live radar dengan animasi detak real-time via Reanimated
 */
export const AnimatedRadarDot: React.FC<AnimatedRadarDotProps> = memo(({ color }) => {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.45, { duration: 800 }),
        withTiming(1, { duration: 800 })
      ),
      -1,
      false
    );
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.45, { duration: 800 }),
        withTiming(1, { duration: 800 })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(scale);
      cancelAnimation(opacity);
    };
  }, [opacity, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.radarDot,
        { backgroundColor: color },
        animStyle,
      ]}
    />
  );
});

AnimatedRadarDot.displayName = 'AnimatedRadarDot';

interface FadeInCardProps {
  children: React.ReactNode;
  delayIndex?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animasi masuk bertahap (staggered entrance) pada kartu konten
 */
export const FadeInCard: React.FC<FadeInCardProps> = memo(({
  children,
  delayIndex = 0,
  style,
}) => {
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(delayIndex * 60, 300)).duration(280)}
      style={style}
    >
      {children}
    </Animated.View>
  );
});

FadeInCard.displayName = 'FadeInCard';

const styles = StyleSheet.create({
  pulseWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseHalo: {
    position: 'absolute',
  },
  radarDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
