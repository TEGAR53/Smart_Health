// ============================================================
// src/components/map/HospitalMarker.tsx
// Custom Marker — Rumah Sakit Se-Indonesia (Readable Radar Pin)
// Menampilkan ikon, label nama + jarak yang terbaca jelas, serta callout IGD.
// ============================================================

import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker, Callout, Circle } from 'react-native-maps';
import { Hospital } from '../../types';
import { DARK_THEME, LIGHT_THEME, GEOFENCE_CONFIG } from '../../constants';
import { formatDistance } from '../../utils/haversine';

interface HospitalMarkerProps {
  hospital: Hospital;
  showGeofence?: boolean;
  isSelected?: boolean;
  themeMode?: 'light' | 'dark';
  onPress?: (hospital: Hospital) => void;
}

/**
 * HospitalMarker — Custom marker untuk rumah sakit di peta.
 *
 * Fitur:
 * - Label pill ringkas (nama singkat + jarak) agar terbaca jelas di radar
 * - Lingkaran geofencing hanya untuk RS terpilih agar peta tidak tumpang tindih
 * - Mendukung Light & Dark Mode
 */
const HospitalMarker = memo<HospitalMarkerProps>(
  ({
    hospital,
    showGeofence = false,
    isSelected = false,
    themeMode = 'light',
    onPress,
  }) => {
    const colors = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;
    const isFullFacility = hospital.hasICU && hospital.hasTraumaCenter;
    const markerColor = isSelected
      ? colors.primary
      : isFullFacility
      ? colors.primary
      : colors.secondary;

    const facilityIcon = isFullFacility ? '🏥' : hospital.hasICU ? '🏨' : '🩺';
    const shortLabel = hospital.shortName || hospital.name;

    return (
      <>
        {/* Lingkaran Geofencing — hanya ditampilkan untuk RS terpilih agar peta tetap bersih */}
        {showGeofence && isSelected && (
          <Circle
            center={hospital.location}
            radius={GEOFENCE_CONFIG.HOSPITAL_ALERT_RADIUS_KM * 1000}
            strokeColor={colors.primary}
            strokeWidth={2}
            fillColor={colors.mapOverlay}
          />
        )}

        {/* Custom Marker */}
        <Marker
          coordinate={hospital.location}
          onPress={() => onPress?.(hospital)}
          tracksViewChanges={isSelected}
          anchor={{ x: 0.5, y: 0.65 }}
        >
          <View style={styles.markerContainer}>
            {isSelected && (
              <View
                style={[styles.selectedHalo, { backgroundColor: colors.mapOverlay }]}
              />
            )}
            <View
              style={[
                styles.markerBody,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: markerColor,
                },
                isSelected && styles.markerBodySelected,
              ]}
            >
              <Text style={styles.markerEmoji}>{facilityIcon}</Text>
            </View>

            {/* Readable Pill Label */}
            <View
              style={[
                styles.labelPill,
                {
                  backgroundColor: isSelected
                    ? colors.primary
                    : themeMode === 'dark'
                    ? 'rgba(15, 23, 42, 0.94)'
                    : 'rgba(255, 255, 255, 0.95)',
                  borderColor: isSelected ? colors.primary : markerColor,
                },
              ]}
            >
              <Text
                style={[
                  styles.labelText,
                  { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                ]}
                numberOfLines={1}
              >
                {shortLabel}
              </Text>
              <Text
                style={[
                  styles.labelDist,
                  { color: isSelected ? '#FFE4E6' : colors.secondary },
                ]}
              >
                {formatDistance(hospital.distanceKm)}
              </Text>
            </View>
          </View>

          {/* Callout Popup */}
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
                {hospital.name}
              </Text>
              <Text style={[styles.calloutAddress, { color: colors.textSecondary }]}>
                {hospital.address}
                {hospital.city ? ` • ${hospital.city}` : ''}
              </Text>

              {/* Badge Fasilitas */}
              <View style={styles.badgeRow}>
                {hospital.hasICU && (
                  <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                    <Text style={styles.badgeText}>ICU</Text>
                  </View>
                )}
                {hospital.hasTraumaCenter && (
                  <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                    <Text style={styles.badgeText}>Trauma</Text>
                  </View>
                )}
                {hospital.isInsideGeofence && (
                  <View style={[styles.badge, { backgroundColor: colors.success }]}>
                    <Text style={styles.badgeText}>Radius 5km</Text>
                  </View>
                )}
              </View>

              {/* Info Jarak & Bed */}
              <View style={styles.calloutRow}>
                <Text style={[styles.calloutInfo, { color: colors.textPrimary }]}>
                  📍 {formatDistance(hospital.distanceKm)}
                </Text>
                <Text style={[styles.calloutInfo, { color: colors.textPrimary }]}>
                  🛏 {hospital.availableBeds} bed
                </Text>
              </View>

              {/* Nomor Darurat */}
              <Text style={[styles.emergencyPhone, { color: colors.primary }]}>
                🚨 IGD: {hospital.emergencyPhone}
              </Text>
              <Text style={[styles.phone, { color: colors.secondary }]}>
                📞 Telp: {hospital.phone}
              </Text>
            </View>
            <View
              style={[styles.calloutArrow, { borderTopColor: colors.surfaceCard }]}
            />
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
  selectedHalo: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    top: -6,
  },
  markerBody: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 5,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  markerBodySelected: {
    borderWidth: 3,
    transform: [{ scale: 1.12 }],
  },
  markerEmoji: {
    fontSize: 17,
  },
  labelPill: {
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    maxWidth: 120,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  labelText: {
    fontSize: 9,
    fontWeight: '800',
  },
  labelDist: {
    fontSize: 8,
    fontWeight: '700',
  },
  callout: {
    width: 245,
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
    fontWeight: '800',
    marginBottom: 2,
  },
  calloutAddress: {
    fontSize: 11,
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
    color: '#FFFFFF',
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
    fontWeight: '600',
  },
  emergencyPhone: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
  phone: {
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

export default HospitalMarker;
