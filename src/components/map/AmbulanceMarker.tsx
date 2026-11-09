// ============================================================
// src/components/map/AmbulanceMarker.tsx
// Custom Marker — Ambulans Real-Time
// Milestone 1: Deliverable #3 (Custom Markers)
// ============================================================

import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker, Callout } from 'react-native-maps';
import { AmbulanceUnit } from '../../types';
import { COLORS } from '../../constants';
import { formatDistance } from '../../utils/haversine';

interface AmbulanceMarkerProps {
  ambulance: AmbulanceUnit;
  onPress?: (ambulance: AmbulanceUnit) => void;
}

/**
 * AmbulanceMarker — Custom marker untuk unit ambulans di peta.
 *
 * Dibungkus dengan React.memo untuk mencegah re-render tidak perlu
 * saat state lain berubah (mematuhi 16ms Mandate).
 *
 * Callout menampilkan: plat nomor, nama driver, status, jarak, & ETA.
 */
const AmbulanceMarker = memo<AmbulanceMarkerProps>(({ ambulance, onPress }) => {
  const statusColor = {
    AVAILABLE: COLORS.success,
    ON_MISSION: COLORS.warning,
    RETURNING: COLORS.secondary,
    OFFLINE: COLORS.textDisabled,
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
      tracksViewChanges={false} // Optimasi: hindari re-render marker berulang
    >
      {/* Custom Marker View */}
      <View style={styles.markerContainer}>
        <View style={[styles.markerBody, { borderColor: statusColor }]}>
          <Text style={styles.markerEmoji}>🚑</Text>
        </View>
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
      </View>

      {/* Callout Popup saat marker ditekan */}
      <Callout tooltip style={styles.callout}>
        <View style={styles.calloutContent}>
          <Text style={styles.calloutTitle}>{ambulance.hospitalName}</Text>
          <Text style={styles.calloutPlate}>🚑 {ambulance.plateNumber}</Text>
          <Text style={styles.calloutDriver}>Pengemudi: {ambulance.driverName}</Text>
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>{statusLabel}</Text>
          </View>
          <View style={styles.calloutRow}>
            <Text style={styles.calloutInfo}>
              📍 {formatDistance(ambulance.distanceKm)}
            </Text>
            <Text style={styles.calloutInfo}>
              ⏱ {ambulance.estimatedArrivalMinutes} menit
            </Text>
          </View>
          <Text style={styles.calloutPhone}>📞 {ambulance.phoneNumber}</Text>
        </View>
        {/* Panah callout */}
        <View style={styles.calloutArrow} />
      </Callout>
    </Marker>
  );
});

AmbulanceMarker.displayName = 'AmbulanceMarker';

const styles = StyleSheet.create({
  markerContainer: {
    alignItems: 'center',
  },
  markerBody: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 2,
    padding: 6,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  markerEmoji: {
    fontSize: 20,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 2,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  callout: {
    width: 220,
  },
  calloutContent: {
    backgroundColor: COLORS.surface,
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
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  calloutPlate: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 2,
  },
  calloutDriver: {
    fontSize: 12,
    color: COLORS.textSecondary,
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
    color: COLORS.surface,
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
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  calloutPhone: {
    fontSize: 11,
    color: COLORS.secondary,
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
    borderTopColor: COLORS.surface,
    alignSelf: 'center',
  },
});

export default AmbulanceMarker;

