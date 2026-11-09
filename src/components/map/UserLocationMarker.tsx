// ============================================================
// src/components/map/UserLocationMarker.tsx
// Custom Marker — Lokasi Pengguna (dengan animasi pulse darurat)
// Milestone 1: Deliverable #3
// ============================================================

import React, { memo, useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Marker } from 'react-native-maps';
import { Coordinates } from '../../types';
import { COLORS } from '../../constants';

interface UserLocationMarkerProps {
  location: Coordinates;
  isPanicActive: boolean;
  heading?: number | null;
}

/**
 * UserLocationMarker — Marker lokasi pengguna dengan efek pulse.
 *
 * Mode Normal: titik biru dengan lingkaran akurasi.
 * Mode Panic (EMERGENCY): pulse merah beranimasi untuk sinyal darurat.
 *
 * Dibungkus React.memo — hanya re-render saat location/isPanic berubah.
 */
const UserLocationMarker = memo<UserLocationMarkerProps>(
  ({ location, isPanicActive, heading }) => {
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const opacityAnim = useRef(new Animated.Value(0.6)).current;

    // Animasi pulse saat mode darurat aktif
    useEffect(() => {
      if (isPanicActive) {
        // Loop animasi pulse merah
        const pulseLoop = Animated.loop(
          Animated.parallel([
            Animated.sequence([
              Animated.timing(pulseAnim, {
                toValue: 1.8,
                duration: 700,
                useNativeDriver: true,
              }),
              Animated.timing(pulseAnim, {
                toValue: 1,
                duration: 700,
                useNativeDriver: true,
              }),
            ]),
            Animated.sequence([
              Animated.timing(opacityAnim, {
                toValue: 0,
                duration: 700,
                useNativeDriver: true,
              }),
              Animated.timing(opacityAnim, {
                toValue: 0.6,
                duration: 700,
                useNativeDriver: true,
              }),
            ]),
          ])
        );
        pulseLoop.start();

        // Cleanup animasi saat komponen unmount atau mode berubah
        return () => {
          pulseLoop.stop();
          pulseAnim.setValue(1);
          opacityAnim.setValue(0.6);
        };
      }
    }, [isPanicActive, pulseAnim, opacityAnim]);

    const dotColor = isPanicActive ? COLORS.primary : COLORS.secondary;
    const pulseColor = isPanicActive
      ? 'rgba(229, 57, 53, 0.4)'
      : 'rgba(21, 101, 192, 0.3)';

    return (
      <Marker
        coordinate={location}
        anchor={{ x: 0.5, y: 0.5 }}
        tracksViewChanges={isPanicActive} // Aktifkan re-render hanya saat animasi
        flat
      >
        <View style={styles.container}>
          {/* Lingkaran Pulse — lebih besar */}
          <Animated.View
            style={[
              styles.pulse,
              {
                backgroundColor: pulseColor,
                transform: [{ scale: pulseAnim }],
                opacity: opacityAnim,
              },
            ]}
          />
          {/* Lingkaran tengah */}
          <View style={[styles.outerRing, { borderColor: dotColor }]} />
          {/* Titik pusat */}
          <View style={[styles.innerDot, { backgroundColor: dotColor }]} />
        </View>
      </Marker>
    );
  }
);

UserLocationMarker.displayName = 'UserLocationMarker';

const styles = StyleSheet.create({
  container: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  outerRing: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: COLORS.surface,
  },
  innerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});

export default UserLocationMarker;

