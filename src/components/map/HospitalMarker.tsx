// ============================================================
// src/components/map/HospitalMarker.tsx
// Custom Marker — Rumah Sakit & Fasilitas Kesehatan
// Milestone 1: Deliverable #3 (Custom Markers + Geofencing)
// ============================================================

import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker, Callout, Circle } from 'react-native-maps';
import { Hospital } from '../../types';
import { COLORS, GEOFENCE_CONFIG } from '../../constants';
import { formatDistance } from '../../utils/haversine';

interface HospitalMarkerProps {
  hospital: Hospital;
  showGeofence?: boolean;
  onPress?: (hospital: Hospital) => void;
}

/**
 * HospitalMarker — Custom marker untuk rumah sakit di peta.
 *
 * Fitur:
 * - Lingkaran geofencing (Circle) di sekitar rumah sakit (radius 5 km)
 * - Callout dengan info lengkap: nama, alamat, ketersediaan ICU, bed, jarak
 * - Warna marker berdasarkan ketersediaan (ada ICU/Trauma Center)
 * - Dibungkus React.memo untuk optimasi performa 60 FPS
 */
const HospitalMarker = memo<HospitalMarkerProps>(
  ({ hospital, showGeofence = true, onPress }) => {
    const isFullFacility = hospital.hasICU && hospital.hasTraumaCenter;
    const markerColor = isFullFacility ? COLORS.primary : COLORS.secondary;

    const facilityIcon = isFullFacility ? '🏥' : hospital.hasICU ? '🏨' : '🏪';

    return (
      <>
        {/* Lingkaran Geofencing — ditampilkan jika pengguna dalam radius */}
        {showGeofence && (
          <Circle
            center={hospital.location}
            radius={GEOFENCE_CONFIG.HOSPITAL_ALERT_RADIUS_KM * 1000} // konversi ke meter
            strokeColor={
              hospital.isInsideGeofence
                ? COLORS.primary
                : COLORS.border
            }
            strokeWidth={1.5}
            fillColor={
              hospital.isInsideGeofence
                ? COLORS.mapOverlay
                : 'rgba(100,100,100,0.05)'
            }
          />
        )}

        {/* Custom Marker */}
        <Marker
          coordinate={hospital.location}
          onPress={() => onPress?.(hospital)}
          tracksViewChanges={false}
        >
          {/* Ikon Marker */}
          <View style={styles.markerContainer}>
            {hospital.isInsideGeofence && (
              <View style={styles.geofencePulse} />
            )}
            <View style={[styles.markerBody, { borderColor: markerColor }]}>
              <Text style={styles.markerEmoji}>{facilityIcon}</Text>
            </View>
            {hospital.isInsideGeofence && (
              <View style={[styles.geofenceDot, { backgroundColor: COLORS.primary }]} />
            )}
          </View>

          {/* Callout Popup */}
          <Callout tooltip style={styles.callout}>
            <View style={styles.calloutContent}>
              <Text style={styles.calloutTitle}>{hospital.name}</Text>
              <Text style={styles.calloutAddress}>{hospital.address}</Text>

              {/* Badge Fasilitas */}
              <View style={styles.badgeRow}>
                {hospital.hasICU && (
                  <View style={[styles.badge, { backgroundColor: COLORS.primary }]}>
                    <Text style={styles.badgeText}>ICU</Text>
                  </View>
                )}
                {hospital.hasTraumaCenter && (
                  <View style={[styles.badge, { backgroundColor: COLORS.accent }]}>
                    <Text style={styles.badgeText}>Trauma</Text>
                  </View>
                )}
                {hospital.isInsideGeofence && (
                  <View style={[styles.badge, { backgroundColor: COLORS.success }]}>
                    <Text style={styles.badgeText}>Dekat</Text>
                  </View>
                )}
              </View>

              {/* Info Jarak & Bed */}
              <View style={styles.calloutRow}>
                <Text style={styles.calloutInfo}>
                  📍 {formatDistance(hospital.distanceKm)}
                </Text>
                <Text style={styles.calloutInfo}>
                  🛏 {hospital.availableBeds} bed
                </Text>
              </View>

              {/* Nomor Darurat */}
              <Text style={styles.emergencyPhone}>
                🚨 Darurat: {hospital.emergencyPhone}
              </Text>
              <Text style={styles.phone}>📞 {hospital.phone}</Text>
            </View>
            <View style={styles.calloutArrow} />
          </Callout>
        </Marker>
      </>
    );
  }
);

HospitalMarker.displayName = 'HospitalMarker';

const styles = StyleSheet.create({
  markerContainer: {
    alignItems: 'center',
  },
  geofencePulse: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.mapOverlay,
    top: -6,
  },
  markerBody: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 2.5,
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
  geofenceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 2,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  callout: {
    width: 230,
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
    marginBottom: 2,
  },
  calloutAddress: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
  },
  badge: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeText: {
    color: COLORS.surface,
    fontSize: 10,
    fontWeight: '700',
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
  emergencyPhone: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '700',
    marginTop: 4,
  },
  phone: {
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

export default HospitalMarker;

