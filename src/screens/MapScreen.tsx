// ============================================================
// src/screens/MapScreen.tsx
// Layar Peta Utama — Smart Health Emergency Response
// Milestone 1: Deliverable #1, #2, #3 (Terintegrasi)
//
// Menampilkan:
// - Peta interaktif (react-native-maps)
// - Lokasi pengguna real-time (useLocationTracking)
// - Custom Markers ambulans terdekat
// - Custom Markers rumah sakit + geofencing circle
// - One-Tap Panic Button
// - Info card ambulans terdekat
// ============================================================

import React, { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Vibration,
} from 'react-native';
import MapView, { PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useAppStore,
  useLocationStore,
  selectUserLocation,
  selectIsPanicActive,
  selectNearestAmbulance,
  selectNearestHospital,
  selectIsTracking,
  selectLocationError,
} from '../store/locationStore';
import useReactiveFacilitySearch from '../hooks/useReactiveFacilitySearch';
import { realtimeStreamManager } from '../services/realtimeEmergencyStream';

import AmbulanceMarker from '../components/map/AmbulanceMarker';
import HospitalMarker from '../components/map/HospitalMarker';
import UserLocationMarker from '../components/map/UserLocationMarker';
import { MedicalVaultModal } from '../components/medical/MedicalVaultModal';
import { RealtimeStatusBanner } from '../components/realtime/RealtimeStatusBanner';
import { FacilitySearchPanel } from '../components/realtime/FacilitySearchPanel';

import { AmbulanceUnit, Hospital } from '../types';
import { LIGHT_THEME, DARK_THEME, COLORS, MAP_CONFIG, EMERGENCY_NUMBERS } from '../constants';
import { formatDistance } from '../utils/haversine';

/**
 * MapScreen — Layar utama peta darurat medis.
 *
 * Separation of Concerns:
 * - Data fetching/tracking: useLocationTracking (hook)
 * - State management: useLocationStore (Zustand)
 * - Presentasi: komponen ini + sub-komponen marker
 */
const MapScreen: React.FC = () => {
  const mapRef = useRef<MapView>(null);
  const [vaultVisible, setVaultVisible] = useState<boolean>(false);

  // ── Precision Selectors — hanya subscribe ke slice yang dibutuhkan ──
  const userLocation = useLocationStore(selectUserLocation);
  const isPanicActive = useLocationStore(selectIsPanicActive);
  const nearestAmbulance = useLocationStore(selectNearestAmbulance);
  const nearestHospital = useLocationStore(selectNearestHospital);
  const isTracking = useLocationStore(selectIsTracking);
  const locationError = useLocationStore(selectLocationError);
  const themeMode = useAppStore((s) => s.themeMode);
  const colors = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;

  // ── RxJS Reactive Search & Filter Pipeline (M3) ───────────
  const { filteredAmbulances, filteredHospitals } = useReactiveFacilitySearch(250);

  const activatePanic = useLocationStore((s) => s.activatePanic);
  const deactivatePanic = useLocationStore((s) => s.deactivatePanic);

  // ── Animasi kamera peta ke lokasi pengguna ────────────────
  useEffect(() => {
    if (userLocation && mapRef.current && !isPanicActive) {
      mapRef.current.animateToRegion(
        {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          ...MAP_CONFIG.DEFAULT_DELTA,
        },
        500 // durasi animasi 500ms
      );
    }
  }, [userLocation?.latitude, userLocation?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom ke lokasi saat Panic aktif
  useEffect(() => {
    if (isPanicActive && userLocation && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          ...MAP_CONFIG.EMERGENCY_DELTA,
        },
        300
      );
    }
  }, [isPanicActive]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Handler Panic Button ──────────────────────────────────
  const handlePanicPress = useCallback(async () => {
    if (isPanicActive) {
      // Konfirmasi nonaktifkan panic
      Alert.alert(
        'Nonaktifkan Mode Darurat?',
        'Apakah Anda yakin kondisi darurat sudah teratasi?',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Ya, Nonaktifkan',
            style: 'destructive',
            onPress: () => {
              deactivatePanic();
              Vibration.cancel();
            },
          },
        ]
      );
    } else {
      // Aktifkan panic
      activatePanic();
      // Vibrasi pola SOS (3x pendek, 3x panjang, 3x pendek)
      Vibration.vibrate([0, 200, 100, 200, 100, 200, 300, 500, 300, 500, 300, 500, 300, 200, 100, 200, 100, 200]);

      const dispatchResult = await realtimeStreamManager.dispatchEmergencyEvent(
        'PANIC_DISPATCH',
        {
          location: userLocation,
          nearestAmbulanceId: nearestAmbulance?.id ?? null,
          triggeredAt: Date.now(),
        }
      );

      const syncStatusNote = dispatchResult.queued
        ? '\n⚠️ Mode Offline: Sinyal diantrekan ke outbox & dikirim otomatis saat koneksi kembali.'
        : '\n📡 Sinyal SOS disiarkan via Real-Time Stream.';

      Alert.alert(
        '🚨 MODE DARURAT AKTIF',
        `Ambulans terdekat: ${nearestAmbulance?.hospitalName ?? 'Mencari...'}\n` +
        `Estimasi tiba: ${nearestAmbulance?.estimatedArrivalMinutes ?? '?'} menit` +
        `${syncStatusNote}\n\n` +
        `Hubungi: ${EMERGENCY_NUMBERS.AMBULANCE}`,
        [
          {
            text: `Hubungi ${EMERGENCY_NUMBERS.AMBULANCE}`,
            onPress: () => {
              Alert.alert('Memanggil 119...');
            },
          },
          { text: 'Tutup', style: 'cancel' },
        ]
      );
    }
  }, [isPanicActive, activatePanic, deactivatePanic, nearestAmbulance, userLocation]);

  // ── Handler Marker ────────────────────────────────────────
  const handleAmbulancePress = useCallback((ambulance: AmbulanceUnit) => {
    // Callout sudah ditampilkan otomatis oleh react-native-maps
    // Handler ini bisa digunakan untuk navigasi/aksi lanjutan
  }, []);

  const handleHospitalPress = useCallback((hospital: Hospital) => {
    // Handler untuk aksi saat marker rumah sakit ditekan
  }, []);

  // ── Region awal peta ──────────────────────────────────────
  const initialRegion = useMemo<Region>(
    () => ({
      latitude: userLocation?.latitude ?? MAP_CONFIG.DEFAULT_LOCATION.latitude,
      longitude: userLocation?.longitude ?? MAP_CONFIG.DEFAULT_LOCATION.longitude,
      ...MAP_CONFIG.DEFAULT_DELTA,
    }),
    [] // hanya dihitung sekali saat mount
  );

  // ── Render marker ambulans (memoized + RxJS filtered) ───────
  const ambulanceMarkers = useMemo(
    () =>
      filteredAmbulances.map((amb) => (
        <AmbulanceMarker
          key={amb.id}
          ambulance={amb}
          onPress={handleAmbulancePress}
        />
      )),
    [filteredAmbulances, handleAmbulancePress]
  );

  // ── Render marker rumah sakit (memoized + RxJS filtered) ────
  const hospitalMarkers = useMemo(
    () =>
      filteredHospitals.map((hosp) => (
        <HospitalMarker
          key={hosp.id}
          hospital={hosp}
          showGeofence
          onPress={handleHospitalPress}
        />
      )),
    [filteredHospitals, handleHospitalPress]
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <View style={[
        styles.header,
        { backgroundColor: colors.headerBg, borderBottomColor: colors.border },
        isPanicActive && { backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FFF1F2', borderBottomColor: colors.primary }
      ]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            {isPanicActive ? '🚨 MODE DARURAT' : '🏥 Smart Health'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {isTracking
              ? isPanicActive
                ? 'Menghubungi layanan darurat...'
                : 'Tracking aktif • Memantau lokasi'
              : 'Memulai layanan lokasi...'}
          </Text>
        </View>

        {/* Action Vault & Tracking Indicator */}
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[
              styles.vaultHeaderBtn,
              { backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD', borderColor: colors.secondaryLight }
            ]}
            onPress={() => setVaultVisible(true)}
            accessibilityLabel="Buka Rekam Medis & Brankas Aman"
          >
            <Text style={styles.vaultHeaderBtnIcon}>🛡️</Text>
            <Text style={[styles.vaultHeaderBtnText, { color: colors.secondary }]}>Medis</Text>
          </TouchableOpacity>
          <View style={[styles.trackingDot, { backgroundColor: isTracking ? colors.success : colors.textDisabled }]} />
        </View>
      </View>

      {/* ── Error Banner ── */}
      {locationError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>⚠️ {locationError}</Text>
        </View>
      )}

      {/* ── Milestone 3: Live Stream Banner & RxJS Search/Filter ── */}
      <View
        style={[
          styles.m3ControlDock,
          { backgroundColor: colors.headerBg, borderBottomColor: colors.border },
        ]}
      >
        <RealtimeStatusBanner compact />
        <FacilitySearchPanel showResultsList={false} />
      </View>

      {/* ── Peta Interaktif ── */}
      {Platform.OS === 'web' ? (
        <View style={[styles.webMapContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.webMapHeader, { backgroundColor: colors.surfaceCard, borderLeftColor: colors.primary }]}>
            <Text style={[styles.webMapTitle, { color: colors.textPrimary }]}>🗺️ Peta Interaktif (Web Simulation Mode)</Text>
            <Text style={[styles.webMapSubtitle, { color: colors.textSecondary }]}>
              Koordinat Anda: {userLocation?.latitude.toFixed(4) ?? -6.2088}, {userLocation?.longitude.toFixed(4) ?? 106.8456}
            </Text>
          </View>

          {/* List Unit Terdekat di Web (RxJS Filtered) */}
          <ScrollView style={styles.webList} contentContainerStyle={styles.webListContent}>
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>🚑 Unit Ambulans di Sekitar ({filteredAmbulances.length})</Text>
            {filteredAmbulances.map((amb) => (
              <View key={amb.id} style={[styles.webCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
                <View style={styles.webCardRow}>
                  <Text style={[styles.webCardTitle, { color: colors.textPrimary }]}>🚑 {amb.hospitalName}</Text>
                  <Text style={styles.webCardBadge}>{amb.status}</Text>
                </View>
                <Text style={[styles.webCardSubtitle, { color: colors.textSecondary }]}>Pengemudi: {amb.driverName} • Plat: {amb.plateNumber}</Text>
                <Text style={[styles.webCardDistance, { color: colors.secondary }]}>📍 {formatDistance(amb.distanceKm)} • ⏱ {amb.estimatedArrivalMinutes} menit tiba</Text>
              </View>
            ))}

            <Text style={[styles.sectionHeader, { color: colors.textPrimary, marginTop: 16 }]}>🏥 Rumah Sakit & Faskes Terdekat ({filteredHospitals.length})</Text>
            {filteredHospitals.map((hosp) => (
              <View
                key={hosp.id}
                style={[
                  styles.webCard,
                  { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                  hosp.isInsideGeofence && { borderColor: colors.primary, backgroundColor: themeMode === 'dark' ? '#3B1E22' : '#FFF8F8' }
                ]}
              >
                <View style={styles.webCardRow}>
                  <Text style={[styles.webCardTitle, { color: colors.textPrimary }]}>🏥 {hosp.name}</Text>
                  {hosp.isInsideGeofence && <Text style={styles.geofenceTag}>🚨 Dalam Radius Geofence</Text>}
                </View>
                <Text style={[styles.webCardSubtitle, { color: colors.textSecondary }]}>{hosp.address}</Text>
                <Text style={[styles.webCardDistance, { color: colors.secondary }]}>📍 {formatDistance(hosp.distanceKm)} • 🛏 {hosp.availableBeds} ranjang • 📞 {hosp.phone}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={initialRegion}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass
          showsScale
          mapType="standard"
          userInterfaceStyle={themeMode}
          toolbarEnabled={false}
        >
          {userLocation && (
            <UserLocationMarker
              location={userLocation}
              isPanicActive={isPanicActive}
              heading={userLocation.heading}
            />
          )}
          {ambulanceMarkers}
          {hospitalMarkers}
        </MapView>
      )}

      {/* ── Tombol Kembali ke Lokasi ── */}
      <TouchableOpacity
        style={[styles.myLocationButton, { backgroundColor: colors.surfaceCard }]}
        onPress={() => {
          if (userLocation && mapRef.current) {
            mapRef.current.animateToRegion(
              {
                latitude: userLocation.latitude,
                longitude: userLocation.longitude,
                ...(isPanicActive
                  ? MAP_CONFIG.EMERGENCY_DELTA
                  : MAP_CONFIG.DEFAULT_DELTA),
              },
              500
            );
          }
        }}
        accessibilityLabel="Kembali ke lokasi saya"
      >
        <Text style={styles.myLocationIcon}>📍</Text>
      </TouchableOpacity>

      {/* ── Info Card Ambulans Terdekat ── */}
      {nearestAmbulance && (
        <View style={[styles.infoCard, { backgroundColor: colors.surfaceCard, borderLeftColor: colors.primary }]}>
          <View style={styles.infoCardHeader}>
            <Text style={[styles.infoCardLabel, { color: colors.textSecondary }]}>🚑 Ambulans Terdekat</Text>
            <Text style={[styles.infoCardDistance, { color: colors.primary }]}>
              {formatDistance(nearestAmbulance.distanceKm)}
            </Text>
          </View>
          <Text style={[styles.infoCardHospital, { color: colors.textPrimary }]}>{nearestAmbulance.hospitalName}</Text>
          <View style={styles.infoCardRow}>
            <Text style={[styles.infoCardDetail, { color: colors.textSecondary }]}>
              ⏱ {nearestAmbulance.estimatedArrivalMinutes} menit
            </Text>
            <Text style={[styles.infoCardDetail, { color: colors.textSecondary }]}>
              🚘 {nearestAmbulance.plateNumber}
            </Text>
            <View
              style={[
                styles.availableBadge,
                {
                  backgroundColor:
                    nearestAmbulance.status === 'AVAILABLE'
                      ? colors.success
                      : colors.warning,
                },
              ]}
            >
              <Text style={styles.availableText}>
                {nearestAmbulance.status === 'AVAILABLE' ? 'Tersedia' : 'Sibuk'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* ── Info Card Rumah Sakit Terdekat ── */}
      {nearestHospital && (
        <View style={[styles.infoCard, styles.hospitalCard, { backgroundColor: colors.surfaceCard, borderLeftColor: colors.secondary }]}>
          <View style={styles.infoCardHeader}>
            <Text style={[styles.infoCardLabel, { color: colors.textSecondary }]}>
              {nearestHospital.isInsideGeofence ? '🔴 ' : ''}🏥 RS Terdekat
            </Text>
            <Text style={[styles.infoCardDistance, { color: colors.secondary }]}>
              {formatDistance(nearestHospital.distanceKm)}
            </Text>
          </View>
          <Text style={[styles.infoCardHospital, { color: colors.textPrimary }]}>{nearestHospital.name}</Text>
          <View style={styles.infoCardRow}>
            <Text style={[styles.infoCardDetail, { color: colors.textSecondary }]}>
              🛏 {nearestHospital.availableBeds} bed tersedia
            </Text>
            {nearestHospital.hasICU && (
              <View style={[styles.availableBadge, { backgroundColor: colors.primary }]}>
                <Text style={styles.availableText}>ICU</Text>
              </View>
            )}
            {nearestHospital.hasTraumaCenter && (
              <View style={[styles.availableBadge, { backgroundColor: colors.accent }]}>
                <Text style={styles.availableText}>Trauma</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* ── ONE-TAP PANIC BUTTON ── */}
      <TouchableOpacity
        style={[styles.panicButton, isPanicActive && styles.panicButtonActive]}
        onPress={handlePanicPress}
        activeOpacity={0.8}
        accessibilityLabel={isPanicActive ? 'Nonaktifkan mode darurat' : 'Aktifkan mode darurat'}
        accessibilityRole="button"
      >
        <Text style={styles.panicButtonIcon}>{isPanicActive ? '✅' : '🆘'}</Text>
        <Text style={styles.panicButtonText}>
          {isPanicActive ? 'BATALKAN\nDARURAT' : 'PANIC\nBUTTON'}
        </Text>
      </TouchableOpacity>

      {/* ── Milestone 2: Medical Vault Modal ── */}
      <MedicalVaultModal
        visible={vaultVisible}
        onClose={() => setVaultVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  headerPanic: {
    backgroundColor: COLORS.panicBackground,
    borderBottomColor: COLORS.primary,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  vaultHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#90CAF9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
  },
  vaultHeaderBtnIcon: {
    fontSize: 13,
  },
  vaultHeaderBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  trackingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  // Error
  errorBanner: {
    backgroundColor: COLORS.warning,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  errorText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },

  // Milestone 3 Dock (Status + RxJS Search)
  m3ControlDock: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
  },

  // Map
  map: {
    flex: 1,
  },

  // Web Styles
  webMapContainer: {
    flex: 1,
    backgroundColor: '#EEF2F6',
    padding: 16,
  },
  webMapHeader: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  webMapTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  webMapSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  webList: {
    flex: 1,
  },
  webListContent: {
    paddingBottom: 160,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  webCard: {
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  webCardGeofence: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFF8F8',
  },
  webCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  webCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  webCardBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.success,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  geofenceTag: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  webCardSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  webCardDistance: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.secondary,
    marginTop: 6,
  },

  // My Location Button
  myLocationButton: {
    position: 'absolute',
    right: 16,
    bottom: 300,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  myLocationIcon: {
    fontSize: 20,
  },

  // Info Cards
  infoCard: {
    position: 'absolute',
    bottom: 180,
    left: 16,
    right: 80,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  hospitalCard: {
    bottom: 100,
    borderLeftColor: COLORS.secondary,
  },
  infoCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  infoCardLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoCardDistance: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '700',
  },
  infoCardHospital: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  infoCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoCardDetail: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  availableBadge: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  availableText: {
    color: COLORS.surface,
    fontSize: 10,
    fontWeight: '700',
  },

  // Panic Button
  panicButton: {
    position: 'absolute',
    bottom: 32,
    alignSelf: 'center',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    borderWidth: 4,
    borderColor: COLORS.primaryLight,
  },
  panicButtonActive: {
    backgroundColor: COLORS.success,
    borderColor: '#A5D6A7',
    shadowColor: COLORS.success,
  },
  panicButtonIcon: {
    fontSize: 32,
    marginBottom: 4,
  },
  panicButtonText: {
    color: COLORS.surface,
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 1,
  },
});

export default MapScreen;

