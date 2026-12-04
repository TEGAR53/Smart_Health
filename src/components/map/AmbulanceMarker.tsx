// ============================================================
// src/components/map/AmbulanceMarker.tsx
// Custom Marker — Ambulans Real-Time
// Mendukung label ETA ringkas & tema Light/Dark Mode
// ============================================================

import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker, Callout } from 'react-native-maps';
import { AmbulanceUnit } from '../../types';
import { DARK_THEME, LIGHT_THEME } from '../../constants';
import { formatDistance } from '../../utils/haversine';

interface AmbulanceMarkerProps {
  ambulance: AmbulanceUnit;
  themeMode?: 'light' | 'dark';
  onPress?: (ambulance: AmbulanceUnit) => void;
}

const AmbulanceMarker = memo<AmbulanceMarkerProps>(
  ({ ambulance, themeMode = 'light', onPress }) => {
    const colors = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;

    const statusColor = {
      AVAILABLE: colors.success,
      ON_MISSION: colors.warning,
      RETURNING: colors.secondary,
      OFFLINE: colors.textDisabled,
    }[ambulance.status];

    const statusLabel = {
      AVAILABLE: 'Tersedia',
      ON_MISSION: 'Dalam Misi',
      RETURNING: 'Kembali',
      OFFLINE: 'Offline',
    }[ambulance.status];

    return (
      <Marker
        coordinate={ambulance.location}
        onPress={() => onPress?.(ambulance)}
        tracksViewChanges={false}
      >
        <View style={styles.markerContainer}>
          <View
            style={[
              styles.markerBody,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: statusColor,
              },
            ]}
          >
            <Text style={styles.markerEmoji}>🚑</Text>
          </View>
          <View style={[styles.etaTag, { backgroundColor: statusColor }]}>
            <Text style={styles.etaTagText}>
              {ambulance.estimatedArrivalMinutes} mnt
            </Text>
          </View>
        </View>

        <Callout tooltip style={styles.callout}>
          <View
            style={[
              styles.calloutContent,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[styles.calloutTitle, { color: colors.textPrimary }]}>
              {ambulance.hospitalName}
            </Text>
            <Text style={[styles.calloutPlate, { color: colors.primary }]}>
              🚑 {ambulance.plateNumber}
            </Text>
            <Text style={[styles.calloutDriver, { color: colors.textSecondary }]}>
              Pengemudi: {ambulance.driverName}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
              <Text style={styles.statusText}>{statusLabel}</Text>
            </View>
            <View style={styles.calloutRow}>
              <Text style={[styles.calloutInfo, { color: colors.textPrimary }]}>
                📍 {formatDistance(ambulance.distanceKm)}
              </Text>
              <Text style={[styles.calloutInfo, { color: colors.textPrimary }]}>
                ⏱ {ambulance.estimatedArrivalMinutes} menit
              </Text>
            </View>
            <Text style={[styles.calloutPhone, { color: colors.secondary }]}>
              📞 {ambulance.phoneNumber}
            </Text>
          </View>
          <View
            style={[styles.calloutArrow, { borderTopColor: colors.surfaceCard }]}
          />
        </Callout>
      </Marker>
    );
  }
);

AmbulanceMarker.displayName = 'AmbulanceMarker';

const styles = StyleSheet.create({
  markerContainer: {
    alignItems: 'center',
  },
  markerBody: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 5,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  markerEmoji: {
    fontSize: 17,
  },
  etaTag: {
    marginTop: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  etaTagText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
  callout: {
    width: 220,
  },
  calloutContent: {
    borderRadius: 12,
    padding: 12,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  calloutPlate: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  calloutDriver: {
    fontSize: 12,
    marginBottom: 6,
  },
  statusBadge: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  calloutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  calloutInfo: {
    fontSize: 12,
    fontWeight: '500',
  },
  calloutPhone: {
    fontSize: 11,
    marginTop: 2,
  },
  calloutArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    alignSelf: 'center',
  },
});

export default AmbulanceMarker;
