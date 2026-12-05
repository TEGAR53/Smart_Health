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

const UserLocationMarker = memo<UserLocationMarkerProps>(
  ({ location, isPanicActive, heading }) => {
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const opacityAnim = useRef(new Animated.Value(0.6)).current;

    useEffect(() => {
      if (isPanicActive) {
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
        tracksViewChanges={isPanicActive}
        flat
      >
        <View style={styles.container}>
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
          <View style={[styles.outerRing, { borderColor: dotColor }]} />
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

