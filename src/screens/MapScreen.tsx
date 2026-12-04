// ============================================================
// src/screens/MapScreen.tsx
// Layar Radar Peta Darurat Medis Se-Indonesia — Smart Health
// Menampilkan:
// - Radar peta interaktif + cincin jangkauan (2 km & 5 km)
// - RS Universitas Muhammadiyah Malang & RS rujukan se-Indonesia + Overpass Live Scan
// - Pencarian & filter RxJS (debounceTime, distinctUntilChanged, switchMap)
// - Bottom Dock non-overlapping + One-Tap Panic Button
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
  KeyboardAvoidingView,
} from 'react-native';
import MapView, { Circle, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  selectMedicalProfile,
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
import { buildSafeSosMedicalSummary } from '../services/supabaseClient';
import {
  getCachedOsmHospitals,
  scanLiveIndonesiaHospitalsAround,
} from '../services/overpassHospitalRadar';
import { getMockAmbulances, getMockHospitals } from '../utils/mockData';

import AmbulanceMarker from '../components/map/AmbulanceMarker';
import HospitalMarker from '../components/map/HospitalMarker';
import UserLocationMarker from '../components/map/UserLocationMarker';
import { MedicalVaultModal } from '../components/medical/MedicalVaultModal';
import { RealtimeStatusBanner } from '../components/realtime/RealtimeStatusBanner';
import { FacilitySearchPanel } from '../components/realtime/FacilitySearchPanel';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  AnimatedPressableScale,
  AnimatedRadarDot,
} from '../components/ui/AnimatedInteractions';

import { AmbulanceUnit, Hospital } from '../types';
import {
  LIGHT_THEME,
  DARK_THEME,
  MAP_CONFIG,
  EMERGENCY_NUMBERS,
  GEOFENCE_CONFIG,
} from '../constants';
import { formatDistance } from '../utils/haversine';
import { safeOpenEmergencyDialer } from '../utils/errorHandler';

const INDONESIA_OVERVIEW_REGION: Region = {
  latitude: -2.5,
  longitude: 118.0,
  latitudeDelta: 18.0,
  longitudeDelta: 30.0,
};

const RS_UMM_COORD = {
  latitude: -7.92488,
  longitude: 112.59974,
};

type RadarScope = 'LOCAL' | 'UMM' | 'INDONESIA';

const MapScreen: React.FC = () => {
  const mapRef = useRef<MapView>(null);
  const [vaultVisible, setVaultVisible] = useState<boolean>(false);
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [radarScope, setRadarScope] = useState<RadarScope>('LOCAL');
  const [isScanningOsm, setIsScanningOsm] = useState<boolean>(false);
  const [showSearchPanel, setShowSearchPanel] = useState<boolean>(false);

  // ── Precision Selectors ────────────────────────────────────
  const userLocation = useLocationStore(selectUserLocation);
  const isPanicActive = useLocationStore(selectIsPanicActive);
  const nearestAmbulance = useLocationStore(selectNearestAmbulance);
  const nearestHospital = useLocationStore(selectNearestHospital);
  const isTracking = useLocationStore(selectIsTracking);
  const locationError = useLocationStore(selectLocationError);
  const medicalProfile = useAppStore(selectMedicalProfile);
  const themeMode = useAppStore((s) => s.themeMode);
  const setNearbyHospitals = useAppStore((s) => s.setNearbyHospitals);
  const colors = useMemo(
    () => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME),
    [themeMode]
  );
  const { isLandscape, width } = useResponsiveLayout();
  const landscapeDockWidth = Math.min(315, Math.max(245, Math.round(width * 0.42)));

  const handleOpenVault = useCallback(() => setVaultVisible(true), []);
  const handleCloseVault = useCallback(() => setVaultVisible(false), []);
  const handleToggleSearchPanel = useCallback(
    () => setShowSearchPanel((prev) => !prev),
    []
  );

  // ── RxJS Reactive Search & Filter Pipeline (M3) ───────────
  const { filteredAmbulances, filteredHospitals } = useReactiveFacilitySearch(250);

  const activatePanic = useLocationStore((s) => s.activatePanic);
  const deactivatePanic = useLocationStore((s) => s.deactivatePanic);
  const setNearbyAmbulances = useLocationStore((s) => s.setNearbyAmbulances);

  const activeHospital = selectedHospital ?? nearestHospital ?? filteredHospitals[0] ?? null;

  // ── Animasi kamera peta ke lokasi pengguna saat pertama kali aktif ──
  useEffect(() => {
    if (userLocation && mapRef.current && !isPanicActive && radarScope === 'LOCAL') {
      mapRef.current.animateToRegion(
        {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          ...MAP_CONFIG.DEFAULT_DELTA,
        },
        500
      );
    }
  }, [userLocation?.latitude, userLocation?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom ke lokasi saat Panic aktif & fokus ke RS terdekat sekitar pengguna
  useEffect(() => {
    if (isPanicActive) {
      setSelectedHospital(null);
      setRadarScope('LOCAL');
      if (userLocation && mapRef.current) {
        mapRef.current.animateToRegion(
          {
            latitude: userLocation.latitude,
            longitude: userLocation.longitude,
            ...MAP_CONFIG.EMERGENCY_DELTA,
          },
          300
        );
      }
    }
  }, [isPanicActive]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fokus kamera ke rumah sakit tertentu ──────────────────
  const focusOnHospital = useCallback((hospital: Hospital) => {
    setSelectedHospital(hospital);
    mapRef.current?.animateToRegion(
      {
        latitude: hospital.location.latitude,
        longitude: hospital.location.longitude,
        latitudeDelta: 0.025,
        longitudeDelta: 0.025,
      },
      600
    );
  }, []);

  // ── Ganti cakupan radar (Sekitar / RS UMM / Indonesia) ────
  const handleSelectScope = useCallback(
    (scope: RadarScope) => {
      setRadarScope(scope);
      if (scope === 'INDONESIA') {
        mapRef.current?.animateToRegion(INDONESIA_OVERVIEW_REGION, 700);
        return;
      }

      if (scope === 'UMM') {
        const ummHospital = filteredHospitals.find((h) => h.id === 'ID-MLG-UMM');
        if (ummHospital) {
          setSelectedHospital(ummHospital);
        }
        mapRef.current?.animateToRegion(
          {
            ...RS_UMM_COORD,
            latitudeDelta: 0.03,
            longitudeDelta: 0.03,
          },
          600
        );
        return;
      }

      // LOCAL
      const target = userLocation ?? MAP_CONFIG.DEFAULT_LOCATION;
      mapRef.current?.animateToRegion(
        {
          latitude: target.latitude,
          longitude: target.longitude,
          ...MAP_CONFIG.DEFAULT_DELTA,
        },
        500
      );
    },
    [filteredHospitals, userLocation]
  );

  // ── Pindai rumah sakit nyata via OpenStreetMap Overpass API ─
  const handleScanLiveOsm = useCallback(async () => {
    const center =
      radarScope === 'UMM'
        ? RS_UMM_COORD
        : userLocation ?? MAP_CONFIG.DEFAULT_LOCATION;

    setIsScanningOsm(true);
    const osmResults = await scanLiveIndonesiaHospitalsAround(center, 15000, true);
    const merged = getMockHospitals(userLocation ?? center, osmResults);
    setNearbyHospitals(merged);
    setIsScanningOsm(false);

    if (osmResults.length > 0) {
      Alert.alert(
        '📡 Radar Live Diperbarui',
        `Berhasil memindai ${osmResults.length} rumah sakit sekitar dari peta OpenStreetMap + ${merged.length} RS nasional terdata.`
      );
    } else {
      Alert.alert(
        '📡 Radar Direktori Nasional',
        `Menampilkan ${merged.length} rumah sakit Indonesia terkurasi (termasuk RS Universitas Muhammadiyah Malang).`
      );
    }
  }, [radarScope, setNearbyHospitals, userLocation]);

  // ── Handler Panic Button ──────────────────────────────────
  const handlePanicPress = useCallback(async () => {
    if (isPanicActive) {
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
      activatePanic();
      setSelectedHospital(null);
      setRadarScope('LOCAL');

      Vibration.vibrate([
        0, 200, 100, 200, 100, 200, 300, 500, 300, 500, 300, 500, 300, 200, 100, 200, 100, 200,
      ]);

      let localNearestAmb = nearestAmbulance;
      let localNearestHosp = nearestHospital;

      if (userLocation) {
        const cachedOsm = getCachedOsmHospitals();
        const freshAmbs = getMockAmbulances(userLocation, cachedOsm);
        const freshHosps = getMockHospitals(userLocation, cachedOsm);
        setNearbyAmbulances(freshAmbs);
        setNearbyHospitals(freshHosps);
        localNearestAmb = freshAmbs[0] ?? localNearestAmb;
        localNearestHosp = freshHosps[0] ?? localNearestHosp;

        mapRef.current?.animateToRegion(
          {
            latitude: userLocation.latitude,
            longitude: userLocation.longitude,
            ...MAP_CONFIG.EMERGENCY_DELTA,
          },
          300
        );
      }

      const dispatchResult = await realtimeStreamManager.dispatchEmergencyEvent(
        'PANIC_DISPATCH',
        {
          location: userLocation,
          nearestAmbulanceId: localNearestAmb?.id ?? null,
          nearestHospitalId: localNearestHosp?.id ?? null,
          medicalSummary: buildSafeSosMedicalSummary(medicalProfile),
          triggeredAt: Date.now(),
        }
      );

      const syncStatusNote = dispatchResult.queued
        ? '\n⚠️ Mode Offline: Sinyal diantrekan ke outbox & dikirim otomatis saat koneksi kembali.'
        : '\n📡 Sinyal SOS disiarkan via Real-Time Stream.';

      Alert.alert(
        '🚨 MODE DARURAT AKTIF',
        `RS terdekat: ${localNearestHosp?.name ?? 'Mencari...'}\n` +
          `Ambulans terdekat: ${localNearestAmb?.hospitalName ?? 'Mencari...'} (${formatDistance(localNearestAmb?.distanceKm ?? 0)})\n` +
          `Estimasi tiba: ${localNearestAmb?.estimatedArrivalMinutes ?? '?'} menit` +
          `${syncStatusNote}\n\n` +
          `Hubungi: ${EMERGENCY_NUMBERS.AMBULANCE}`,
        [
          {
            text: `Hubungi ${localNearestHosp?.emergencyPhone || EMERGENCY_NUMBERS.AMBULANCE}`,
            onPress: () => {
              void safeOpenEmergencyDialer(
                localNearestHosp?.emergencyPhone || EMERGENCY_NUMBERS.AMBULANCE,
                localNearestHosp?.shortName || 'Ambulans 119'
              );
            },
          },
          { text: 'Tutup', style: 'cancel' },
        ]
      );
    }
  }, [
    isPanicActive,
    activatePanic,
    deactivatePanic,
    nearestAmbulance,
    nearestHospital,
    setNearbyAmbulances,
    setNearbyHospitals,
    userLocation,
  ]);

  const handleAmbulancePress = useCallback((ambulance: AmbulanceUnit) => {
    mapRef.current?.animateToRegion(
      {
        latitude: ambulance.location.latitude,
        longitude: ambulance.location.longitude,
        latitudeDelta: 0.025,
        longitudeDelta: 0.025,
      },
      450
    );
  }, []);

  const handleHospitalPress = useCallback((hospital: Hospital) => {
    setSelectedHospital(hospital);
  }, []);

  const initialRegion = useMemo<Region>(
    () => ({
      latitude: userLocation?.latitude ?? RS_UMM_COORD.latitude,
      longitude: userLocation?.longitude ?? RS_UMM_COORD.longitude,
      ...MAP_CONFIG.DEFAULT_DELTA,
    }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ── Render marker ambulans (memoized + RxJS filtered) ───────
  const ambulanceMarkers = useMemo(
    () =>
      filteredAmbulances.map((amb) => (
        <AmbulanceMarker
          key={amb.id}
          ambulance={amb}
          themeMode={themeMode}
          onPress={handleAmbulancePress}
        />
      )),
    [filteredAmbulances, handleAmbulancePress, themeMode]
  );

  // ── Render marker rumah sakit (memoized + RxJS filtered) ────
  const hospitalMarkers = useMemo(
    () =>
      filteredHospitals.map((hosp) => (
        <HospitalMarker
          key={hosp.id}
          hospital={hosp}
          showGeofence
          isSelected={activeHospital?.id === hosp.id}
          themeMode={themeMode}
          onPress={handleHospitalPress}
        />
      )),
    [activeHospital?.id, filteredHospitals, handleHospitalPress, themeMode]
  );

  const scopeChipsContent = (
    <>
      <TouchableOpacity
        style={[
          styles.scopeChip,
          { backgroundColor: colors.inputBg, borderColor: colors.border },
          radarScope === 'LOCAL' && {
            backgroundColor: colors.secondary,
            borderColor: colors.secondary,
          },
        ]}
        onPress={() => handleSelectScope('LOCAL')}
      >
        <Text
          style={[
            styles.scopeChipText,
            { color: radarScope === 'LOCAL' ? '#FFFFFF' : colors.textPrimary },
          ]}
        >
          📍 Sekitar Saya
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.scopeChip,
          { backgroundColor: colors.inputBg, borderColor: colors.border },
          radarScope === 'UMM' && {
            backgroundColor: colors.primary,
            borderColor: colors.primary,
          },
        ]}
        onPress={() => handleSelectScope('UMM')}
      >
        <Text
          style={[
            styles.scopeChipText,
            { color: radarScope === 'UMM' ? '#FFFFFF' : colors.textPrimary },
          ]}
        >
          🏥 RS UMM Malang
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.scopeChip,
          { backgroundColor: colors.inputBg, borderColor: colors.border },
          radarScope === 'INDONESIA' && {
            backgroundColor: colors.primary,
            borderColor: colors.primary,
          },
        ]}
        onPress={() => handleSelectScope('INDONESIA')}
      >
        <Text
          style={[
            styles.scopeChipText,
            { color: radarScope === 'INDONESIA' ? '#FFFFFF' : colors.textPrimary },
          ]}
        >
          🇮🇩 Se-Indonesia ({filteredHospitals.length})
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.scopeChip,
          {
            backgroundColor: themeMode === 'dark' ? '#143823' : '#DCFCE7',
            borderColor: colors.success,
          },
        ]}
        onPress={handleScanLiveOsm}
        disabled={isScanningOsm}
      >
        <Text style={[styles.scopeChipText, { color: colors.success }]}>
          {isScanningOsm ? '⏳ Memindai...' : '🔄 Pindai RS'}
        </Text>
      </TouchableOpacity>
    </>
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      {/* ── Header (Ramping di Landscape agar peta maksimal) ── */}
      <View
        style={[
          styles.header,
          isLandscape && styles.headerLandscape,
          { backgroundColor: colors.headerBg, borderBottomColor: colors.border },
          isPanicActive && {
            backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FFF1F2',
            borderBottomColor: colors.primary,
          },
        ]}
      >
        <View style={styles.headerLeft}>
          <Text
            style={[
              styles.headerTitle,
              isLandscape && styles.headerTitleLandscape,
              { color: colors.textPrimary },
            ]}
            numberOfLines={1}
          >
            {isPanicActive ? '🚨 MODE DARURAT' : '📡 Radar Rumah Sakit Indonesia'}
          </Text>
          {!isLandscape && (
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {isTracking
                ? `${filteredHospitals.length} RS terdeteksi • Radius geofence 5 km`
                : 'Memulai layanan lokasi GPS...'}
            </Text>
          )}
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[
              styles.vaultHeaderBtn,
              {
                backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD',
                borderColor: colors.secondaryLight,
              },
            ]}
            onPress={handleOpenVault}
            accessibilityLabel="Buka Rekam Medis & Brankas Aman"
          >
            <Text style={styles.vaultHeaderBtnIcon}>🛡️</Text>
            <Text style={[styles.vaultHeaderBtnText, { color: colors.secondary }]}>
              Medis
            </Text>
          </TouchableOpacity>
          <AnimatedRadarDot
            color={isTracking ? colors.success : colors.textDisabled}
          />
        </View>
      </View>

      {/* ── Error Banner ── */}
      {locationError && (
        <View style={[styles.errorBanner, { backgroundColor: colors.warning }]}>
          <Text style={[styles.errorText, { color: '#0F172A' }]}>
            ⚠️ {locationError}
          </Text>
        </View>
      )}

      {/* ── Portrait Compact Top Dock (di Landscape pindah ke Side Panel agar Peta 100% penuh) ── */}
      {!isLandscape && (
        <View
          style={[
            styles.m3ControlDock,
            { backgroundColor: colors.headerBg, borderBottomColor: colors.border },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scopeRow}
          >
            <TouchableOpacity
              style={[
                styles.scopeChip,
                {
                  backgroundColor: showSearchPanel ? colors.primary : colors.inputBg,
                  borderColor: showSearchPanel ? colors.primary : colors.border,
                },
              ]}
              onPress={handleToggleSearchPanel}
            >
              <Text
                style={[
                  styles.scopeChipText,
                  { color: showSearchPanel ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {showSearchPanel ? '✕ Tutup Cari' : '🔍 Cari & Status'}
              </Text>
            </TouchableOpacity>
            {scopeChipsContent}
          </ScrollView>

          {showSearchPanel && (
            <View style={styles.expandedSearchPanel}>
              <RealtimeStatusBanner compact />
              <FacilitySearchPanel
                showResultsList={false}
                onSelectHospital={(hosp) => {
                  focusOnHospital(hosp);
                  setShowSearchPanel(false);
                }}
              />
            </View>
          )}
        </View>
      )}

      {/* ── Split Container Responsif (Column di Portrait, Side-by-Side di Landscape) ── */}
      <View style={[styles.mapDockContainer, isLandscape && styles.mapDockContainerLandscape]}>
      {/* ── Peta Interaktif ── */}
      {Platform.OS === 'web' ? (
        <View style={[styles.webMapContainer, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.webMapHeader,
              { backgroundColor: colors.surfaceCard, borderLeftColor: colors.primary },
            ]}
          >
            <Text style={[styles.webMapTitle, { color: colors.textPrimary }]}>
              📡 Radar Rumah Sakit Se-Indonesia (Web Simulation)
            </Text>
            <Text style={[styles.webMapSubtitle, { color: colors.textSecondary }]}>
              Koordinat GPS Anda:{' '}
              {userLocation?.latitude.toFixed(4) ?? RS_UMM_COORD.latitude.toFixed(4)},{' '}
              {userLocation?.longitude.toFixed(4) ?? RS_UMM_COORD.longitude.toFixed(4)} •{' '}
              Menampilkan {filteredHospitals.length} RS
            </Text>
          </View>

          <ScrollView style={styles.webList} contentContainerStyle={styles.webListContent}>
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>
              🏥 Daftar Rumah Sakit Indonesia ({filteredHospitals.length})
            </Text>
            {filteredHospitals.map((hosp) => (
              <TouchableOpacity
                key={hosp.id}
                style={[
                  styles.webCard,
                  { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                  activeHospital?.id === hosp.id && {
                    borderColor: colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setSelectedHospital(hosp)}
                activeOpacity={0.85}
              >
                <View style={styles.webCardRow}>
                  <Text style={[styles.webCardTitle, { color: colors.textPrimary }]}>
                    🏥 {hosp.name}
                  </Text>
                  {hosp.isInsideGeofence && (
                    <Text style={styles.geofenceTag}>🚨 Radius 5km</Text>
                  )}
                </View>
                <Text style={[styles.webCardSubtitle, { color: colors.textSecondary }]}>
                  {hosp.city ? `${hosp.city}, ${hosp.province} • ` : ''}
                  {hosp.address}
                </Text>
                <Text style={[styles.webCardDistance, { color: colors.secondary }]}>
                  📍 {formatDistance(hosp.distanceKm)} • 🛏 {hosp.availableBeds} bed • 🚨 IGD{' '}
                  {hosp.emergencyPhone}
                </Text>
              </TouchableOpacity>
            ))}

            <Text
              style={[styles.sectionHeader, { color: colors.textPrimary, marginTop: 14 }]}
            >
              🚑 Unit Ambulans Siaga ({filteredAmbulances.length})
            </Text>
            {filteredAmbulances.map((amb) => (
              <View
                key={amb.id}
                style={[
                  styles.webCard,
                  { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                ]}
              >
                <View style={styles.webCardRow}>
                  <Text style={[styles.webCardTitle, { color: colors.textPrimary }]}>
                    🚑 {amb.hospitalName}
                  </Text>
                  <Text style={styles.webCardBadge}>{amb.status}</Text>
                </View>
                <Text style={[styles.webCardSubtitle, { color: colors.textSecondary }]}>
                  Pengemudi: {amb.driverName} • Plat: {amb.plateNumber}
                </Text>
                <Text style={[styles.webCardDistance, { color: colors.secondary }]}>
                  📍 {formatDistance(amb.distanceKm)} • ⏱ {amb.estimatedArrivalMinutes} menit tiba
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.mapWrapper}>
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
            {/* Concentric Radar Sweep Rings (2 km & 5 km) berpusat pada User */}
            {userLocation && (
              <>
                <Circle
                  center={userLocation}
                  radius={GEOFENCE_CONFIG.EMERGENCY_ZONE_RADIUS_KM * 1000}
                  strokeColor="rgba(21, 101, 192, 0.45)"
                  strokeWidth={1.5}
                  fillColor="rgba(21, 101, 192, 0.06)"
                />
                <Circle
                  center={userLocation}
                  radius={GEOFENCE_CONFIG.HOSPITAL_ALERT_RADIUS_KM * 1000}
                  strokeColor="rgba(229, 57, 53, 0.4)"
                  strokeWidth={1.5}
                  fillColor="rgba(229, 57, 53, 0.04)"
                />
                <UserLocationMarker
                  location={userLocation}
                  isPanicActive={isPanicActive}
                  heading={userLocation.heading}
                />
              </>
            )}

            {ambulanceMarkers}
            {hospitalMarkers}
          </MapView>

          {/* Tombol Kembali ke Lokasi Saya (kanan atas area peta) */}
          <TouchableOpacity
            style={[styles.myLocationButton, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={() => handleSelectScope('LOCAL')}
            accessibilityLabel="Kembali ke lokasi saya"
          >
            <Text style={styles.myLocationIcon}>📍</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── NON-OVERLAPPING BOTTOM / SIDE RADAR DOCK ── */}
      <View
        style={[
          styles.bottomDock,
          isLandscape && [styles.bottomDockLandscape, { width: landscapeDockWidth }],
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderLeftColor: colors.border,
          },
        ]}
      >
        <ScrollView
          style={isLandscape ? styles.landscapeDockScroll : styles.portraitDockScroll}
          contentContainerStyle={isLandscape ? styles.landscapeDockScrollContent : styles.portraitDockWrap}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Di Landscape, kontrol Search + Status + Scope ditaruh di Side Panel ini agar Peta tampil penuh */}
          {isLandscape && (
            <View style={styles.landscapeControlsBlock}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.scopeRow}
              >
                {scopeChipsContent}
              </ScrollView>
              <RealtimeStatusBanner compact />
              <FacilitySearchPanel
                showResultsList={false}
                onSelectHospital={focusOnHospital}
              />
            </View>
          )}

          {/* Kartu RS Terpilih / Terdekat */}
          {activeHospital && (
            <View
              style={[
                styles.dockHospitalCard,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: colors.border,
                  borderLeftColor: colors.secondary,
                },
              ]}
            >
              <View style={styles.dockHeaderRow}>
                <Text style={[styles.dockLabel, { color: colors.secondary }]} numberOfLines={1}>
                  {activeHospital.isInsideGeofence ? '🔴 ' : ''}🏥{' '}
                  {selectedHospital ? 'RS TERPILIH' : 'RS TERDEKAT'} •{' '}
                  {activeHospital.city ?? 'Indonesia'}
                </Text>
                <Text style={[styles.dockDistance, { color: colors.primary }]}>
                  {formatDistance(activeHospital.distanceKm)}
                </Text>
              </View>

              <Text
                style={[styles.dockHospitalName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {activeHospital.name}
              </Text>

              <View style={styles.dockMetaActions}>
                <View style={styles.dockBadges}>
                  <Text style={[styles.dockDetail, { color: colors.textSecondary }]}>
                    🛏 {activeHospital.availableBeds} bed
                  </Text>
                  {activeHospital.hasICU && (
                    <View style={[styles.miniBadge, { backgroundColor: colors.primary }]}>
                      <Text style={styles.miniBadgeText}>ICU</Text>
                    </View>
                  )}
                  {activeHospital.hasTraumaCenter && (
                    <View style={[styles.miniBadge, { backgroundColor: colors.accent }]}>
                      <Text style={styles.miniBadgeText}>Trauma</Text>
                    </View>
                  )}
                </View>

                <View style={styles.dockButtons}>
                  <TouchableOpacity
                    style={[styles.dockActionBtn, { backgroundColor: colors.inputBg }]}
                    onPress={() => focusOnHospital(activeHospital)}
                  >
                    <Text style={[styles.dockActionText, { color: colors.textPrimary }]}>
                      🎯 Fokus
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.dockActionBtn, { backgroundColor: colors.success }]}
                    onPress={() => {
                      void safeOpenEmergencyDialer(
                        activeHospital.emergencyPhone,
                        activeHospital.shortName || activeHospital.name
                      );
                    }}
                  >
                    <Text style={[styles.dockActionText, { color: '#FFFFFF' }]}>
                      📞 IGD
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Baris Bawah: Strip Ambulans Terdekat (kiri) + Panic Button (kanan) */}
        <View style={styles.dockFooterRow}>
          {nearestAmbulance ? (
            <TouchableOpacity
              style={[
                styles.dockAmbulanceStrip,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: colors.border,
                  borderLeftColor: colors.primary,
                },
              ]}
              onPress={() => handleAmbulancePress(nearestAmbulance)}
              activeOpacity={0.85}
            >
              <Text style={[styles.ambTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                🚑 {nearestAmbulance.hospitalName}
              </Text>
              <Text style={[styles.ambMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                ⏱ {nearestAmbulance.estimatedArrivalMinutes} mnt •{' '}
                {formatDistance(nearestAmbulance.distanceKm)} • {nearestAmbulance.plateNumber}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.dockAmbulanceStrip} />
          )}

          <AnimatedPressableScale
            style={[
              styles.panicButton,
              {
                backgroundColor: isPanicActive ? colors.success : colors.primary,
                borderColor: isPanicActive ? '#A5D6A7' : colors.primaryLight,
              },
            ]}
            onPress={handlePanicPress}
            scaleTo={0.92}
            accessibilityLabel={
              isPanicActive ? 'Nonaktifkan mode darurat' : 'Aktifkan mode darurat'
            }
            accessibilityRole="button"
          >
            <Text style={styles.panicButtonIcon}>{isPanicActive ? '✅' : '🆘'}</Text>
            <Text style={styles.panicButtonText}>
              {isPanicActive ? 'BATALKAN' : 'PANIC SOS'}
            </Text>
          </AnimatedPressableScale>
        </View>
      </View>
      </View>

      {/* ── Milestone 2: Medical Vault Modal ── */}
      <MedicalVaultModal
        visible={vaultVisible}
        onClose={handleCloseVault}
      />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerLandscape: {
    paddingVertical: 5,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerTitleLandscape: {
    fontSize: 14,
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  vaultHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 18,
    gap: 4,
  },
  vaultHeaderBtnIcon: {
    fontSize: 13,
  },
  vaultHeaderBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  trackingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  errorBanner: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  m3ControlDock: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  expandedSearchPanel: {
    marginTop: 8,
  },
  landscapeDockScroll: {
    flex: 1,
  },
  portraitDockScroll: {
    flexGrow: 0,
  },
  landscapeDockScrollContent: {
    gap: 8,
    paddingBottom: 6,
  },
  portraitDockWrap: {
    gap: 8,
  },
  landscapeControlsBlock: {
    gap: 6,
  },
  scopeRow: {
    gap: 8,
    paddingTop: 2,
  },
  scopeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  scopeChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  myLocationButton: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  myLocationIcon: {
    fontSize: 19,
  },

  // Web Mode
  webMapContainer: {
    flex: 1,
    padding: 14,
  },
  webMapHeader: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  webMapTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  webMapSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  webList: {
    flex: 1,
  },
  webListContent: {
    paddingBottom: 24,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  webCard: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
  },
  webCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  webCardTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  webCardBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#16A34A',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  geofenceTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  webCardSubtitle: {
    fontSize: 11,
    marginTop: 4,
  },
  webCardDistance: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },

  // Non-overlapping Bottom / Side Radar Dock
  mapDockContainer: {
    flex: 1,
    flexDirection: 'column',
  },
  mapDockContainerLandscape: {
    flexDirection: 'row',
  },
  bottomDock: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  bottomDockLandscape: {
    width: 320,
    borderTopWidth: 0,
    borderLeftWidth: 1,
    justifyContent: 'space-between',
  },
  dockHospitalCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 10,
  },
  dockHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  dockLabel: {
    flex: 1,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  dockDistance: {
    fontSize: 12,
    fontWeight: '800',
  },
  dockHospitalName: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    marginBottom: 6,
  },
  dockMetaActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  dockBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dockDetail: {
    fontSize: 11,
    fontWeight: '600',
  },
  miniBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  miniBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  dockButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  dockActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  dockActionText: {
    fontSize: 11,
    fontWeight: '800',
  },
  dockFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dockAmbulanceStrip: {
    flex: 1,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  ambTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  ambMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  panicButton: {
    width: 78,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    elevation: 4,
  },
  panicButtonIcon: {
    fontSize: 18,
    textAlign: 'center',
  },
  panicButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginTop: 1,
  },
});

export default React.memo(MapScreen);
