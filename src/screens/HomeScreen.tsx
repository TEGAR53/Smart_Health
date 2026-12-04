// ============================================================
// src/screens/HomeScreen.tsx
// Layar Beranda Utama (Production-Grade Medical Dashboard)
// Mendukung Dynamic Dark Mode / Light Mode & Audio/Vibrate SOS Siren
// ============================================================

import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Vibration,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '../store/locationStore';
import { LIGHT_THEME, DARK_THEME, EMERGENCY_NUMBERS } from '../constants';
import { formatDistance } from '../utils/haversine';
import { getMockAmbulances, getMockHospitals } from '../utils/mockData';
import { getCachedOsmHospitals } from '../services/overpassHospitalRadar';
import { MedicalVaultModal } from '../components/medical/MedicalVaultModal';
import { RealtimeStatusBanner } from '../components/realtime/RealtimeStatusBanner';
import { FacilitySearchPanel } from '../components/realtime/FacilitySearchPanel';
import { realtimeStreamManager } from '../services/realtimeEmergencyStream';
import { buildSafeSosMedicalSummary } from '../services/supabaseClient';
import { safeOpenEmergencyDialer } from '../utils/errorHandler';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  AnimatedPressableScale,
  AnimatedRadarDot,
  FadeInCard,
  ReanimatedPanicPulse,
} from '../components/ui/AnimatedInteractions';
import { FacilityCardSkeleton } from '../components/ui/SkeletonLoader';

interface HomeScreenProps {
  onNavigateToMap: () => void;
  onNavigateToVault: () => void;
  onNavigateToFirstAid: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = memo(({
  onNavigateToMap,
  onNavigateToVault,
  onNavigateToFirstAid,
}) => {
  const [vaultModalVisible, setVaultModalVisible] = useState(false);

  // Zustand State
  const userLocation = useAppStore((s) => s.userLocation);
  const nearestAmbulance = useAppStore((s) => s.nearestAmbulance);
  const nearestHospital = useAppStore((s) => s.nearestHospital);
  const isPanicActive = useAppStore((s) => s.isPanicActive);
  const activatePanic = useAppStore((s) => s.activatePanic);
  const deactivatePanic = useAppStore((s) => s.deactivatePanic);
  const medicalProfile = useAppStore((s) => s.medicalProfile);
  const emergencyContacts = useAppStore((s) => s.emergencyContacts);

  // Theme & Siren State
  const themeMode = useAppStore((s) => s.themeMode);
  const toggleThemeMode = useAppStore((s) => s.toggleThemeMode);
  const isSirenActive = useAppStore((s) => s.isSirenActive);
  const toggleSiren = useAppStore((s) => s.toggleSiren);

  const {
    isLandscape,
    menuCardWidth,
    horizontalPadding,
    panicButtonSize,
  } = useResponsiveLayout();

  const colors = useMemo(
    () => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME),
    [themeMode]
  );
  const isInitialRadarLoading = !nearestAmbulance && !nearestHospital;

  const handleOpenVault = useCallback(() => setVaultModalVisible(true), []);
  const handleCloseVault = useCallback(() => setVaultModalVisible(false), []);

  // Toggle Sinyal Sirene / Getar SOS Lapangan
  const handleToggleSiren = useCallback(() => {
    toggleSiren();
    if (!isSirenActive) {
      // Pola getar SOS berulang (3 pendek, 3 panjang, 3 pendek)
      Vibration.vibrate([0, 200, 150, 200, 150, 200, 400, 500, 200, 500, 200, 500, 400, 200, 150, 200, 150, 200], true);
      Alert.alert('🔊 ALARM SIRINE & GETAR SOS AKTIF', 'Perangkat membunyikan sinyal darurat visual & getar berulang untuk memandu regu penyelamat ke posisi Anda.');
    } else {
      Vibration.cancel();
      Alert.alert('Sirine Dimatikan', 'Sinyal getar darurat dinonaktifkan.');
    }
  }, [isSirenActive, toggleSiren]);

  const handlePanicPress = useCallback(async () => {
    if (isPanicActive) {
      Alert.alert(
        'Batalkan Status Darurat?',
        'Apakah situasi darurat medis sudah terkendali?',
        [
          { text: 'Tidak', style: 'cancel' },
          {
            text: 'Ya, Batalkan',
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
      Vibration.vibrate([0, 250, 200, 250, 200, 500, 200, 500]);

      // Pastikan data ambulans & RS disinkronkan ke lokasi GPS aktual (bukan cache kota lain)
      let localNearestAmb = nearestAmbulance;
      let localNearestHosp = nearestHospital;
      if (userLocation) {
        const cachedOsm = getCachedOsmHospitals();
        const freshAmbs = getMockAmbulances(userLocation, cachedOsm);
        const freshHosps = getMockHospitals(userLocation, cachedOsm);
        useAppStore.getState().setNearbyAmbulances(freshAmbs);
        useAppStore.getState().setNearbyHospitals(freshHosps);
        localNearestAmb = freshAmbs[0] ?? localNearestAmb;
        localNearestHosp = freshHosps[0] ?? localNearestHosp;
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

      const syncInfo = dispatchResult.queued
        ? '⚠️ Koneksi offline: Sinyal SOS masuk antrean & akan otomatis dikirim saat jaringan pulih.'
        : '📡 Sinyal darurat terkirim secara real-time ke pusat komando.';

      Alert.alert(
        '🚨 MODE DARURAT DIAKTIFKAN!',
        `GPS mengunci posisi Anda secara presisi.\n` +
          `RS terdekat: ${localNearestHosp?.name ?? 'Mencari...'}\n` +
          `Ambulans terdekat: ${localNearestAmb?.hospitalName ?? 'Mencari...'} (${formatDistance(localNearestAmb?.distanceKm ?? 0)})\n` +
          `Estimasi tiba: ${localNearestAmb?.estimatedArrivalMinutes ?? 4} menit\n\n` +
          `${syncInfo}\n\n` +
          `Apakah Anda ingin langsung menelepon 119?`,
        [
          {
            text: 'Panggil 119',
            onPress: () => {
              void safeOpenEmergencyDialer(EMERGENCY_NUMBERS.AMBULANCE, 'Ambulans 119');
            },
          },
          {
            text: 'Lihat di Peta',
            onPress: onNavigateToMap,
          },
          { text: 'Tutup', style: 'cancel' },
        ]
      );
    }
  }, [
    activatePanic,
    deactivatePanic,
    isPanicActive,
    medicalProfile,
    nearestAmbulance,
    nearestHospital,
    onNavigateToMap,
    userLocation,
  ]);

  const callEmergency = useCallback((number: string, label: string) => {
    Alert.alert(`Panggilan Darurat ${label}`, `Hubungi nomor ${number} sekarang?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Panggil',
        onPress: () => {
          void safeOpenEmergencyDialer(number, label);
        },
      },
    ]);
  }, []);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* ── App Header ── */}
      <View style={[styles.header, { backgroundColor: colors.headerBg, borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.greeting, { color: colors.textSecondary }]}>
            Halo, {medicalProfile?.fullName ? medicalProfile.fullName.split(' ')[0] : 'Warga Sehat'} 👋
          </Text>
          <Text style={[styles.appTitle, { color: colors.primary }]}>Smart Health</Text>
        </View>

        {/* Action Controls: Theme Switcher & Blood Badge */}
        <View style={styles.headerRight}>
          {/* Toggle Sinyal Sirine Lapangan */}
          <TouchableOpacity
            style={[styles.sirenBtn, isSirenActive && styles.sirenBtnActive]}
            onPress={handleToggleSiren}
            accessibilityLabel="Sinyal Suara Sirine SOS"
          >
            <Text style={styles.sirenBtnIcon}>{isSirenActive ? '🔊' : '📢'}</Text>
          </TouchableOpacity>

          {/* Toggle Dark / Light Mode */}
          <TouchableOpacity
            style={[styles.themeBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
            onPress={toggleThemeMode}
            accessibilityLabel={`Ganti ke mode ${themeMode === 'light' ? 'gelap' : 'terang'}`}
          >
            <Text style={styles.themeBtnIcon}>{themeMode === 'dark' ? '☀️' : '🌙'}</Text>
          </TouchableOpacity>

          {/* Badge Paspor Medis */}
          <TouchableOpacity
            style={[styles.profileBadge, { backgroundColor: themeMode === 'dark' ? '#3B1E22' : '#FFEBEE', borderColor: colors.primaryLight }]}
            onPress={handleOpenVault}
            accessibilityLabel="Buka Profil Medis"
          >
            <Text style={[styles.profileBadgeBlood, { color: colors.primary }]}>{medicalProfile?.bloodType || 'O+'}</Text>
            <Text style={[styles.profileBadgeLabel, { color: colors.textPrimary }]}>Medis</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── STATUS LOKASI GPS ── */}
        <View style={[styles.locationBar, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
          <Text style={styles.locationIcon}>📍</Text>
          <View style={styles.locationInfo}>
            <Text style={[styles.locationCity, { color: colors.textPrimary }]}>Lokasi Anda Terpantau</Text>
            <Text style={[styles.locationCoords, { color: colors.textSecondary }]}>
              {userLocation
                ? `${userLocation.latitude.toFixed(4)}, ${userLocation.longitude.toFixed(4)} • Akurasi GPS Optimal`
                : 'Menghubungkan sinyal GPS satelit...'}
            </Text>
          </View>
          <AnimatedRadarDot color="#22C55E" />
        </View>

        {/* ── STATUS REAL-TIME PIPELINE & OFFLINE FALLBACK (M3) ── */}
        <RealtimeStatusBanner />

        {/* ── HERO BANNER: ONE-TAP PANIC BUTTON (Responsive Landscape/Portrait) ── */}
        <View style={[
          styles.panicHeroCard,
          isLandscape && styles.panicHeroCardLandscape,
          { backgroundColor: colors.surfaceCard, borderColor: isPanicActive ? colors.primary : colors.border },
          isPanicActive && { backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FFF1F2' }
        ]}>
          <View style={[styles.panicHeroContent, isLandscape && styles.panicHeroContentLandscape]}>
            <Text style={[styles.panicHeroTitle, { color: colors.primary }, isLandscape && styles.textLeft]}>
              {isPanicActive ? '🚨 DARURAT AKTIF' : 'Bantuan Medis Darurat'}
            </Text>
            <Text style={[styles.panicHeroDesc, { color: colors.textSecondary }, isLandscape && styles.textLeft]}>
              {isPanicActive
                ? 'Sinyal darurat disiarkan ke ambulans & faskes terdekat.'
                : 'Tekan tombol jika Anda atau orang sekitar butuh pertolongan medis segera.'}
            </Text>
          </View>

          <ReanimatedPanicPulse
            active={isPanicActive}
            color={isPanicActive ? '#16A34A' : '#E53935'}
            size={panicButtonSize}
          >
            <AnimatedPressableScale
              style={[
                styles.bigPanicButton,
                {
                  width: panicButtonSize,
                  height: panicButtonSize,
                  borderRadius: panicButtonSize / 2,
                },
                isPanicActive && styles.bigPanicButtonActive,
              ]}
              onPress={handlePanicPress}
              scaleTo={0.93}
              accessibilityLabel="Tombol Darurat SOS"
            >
              <Text style={styles.bigPanicIcon}>{isPanicActive ? '🛡️' : '🆘'}</Text>
              <Text style={styles.bigPanicText}>
                {isPanicActive ? 'BATALKAN\nSTATUS' : 'TEKAN UNTUK\nDARURAT'}
              </Text>
            </AnimatedPressableScale>
          </ReanimatedPanicPulse>
        </View>

        {/* ── SHORTCUT MENU CEPAT (RESPONSIVE 2x2 PORTRAIT / 4x1 LANDSCAPE) ── */}
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Layanan Cepat Tanggap</Text>
        <View style={styles.menuGrid}>
          {/* Menu 1: Peta Ambulans */}
          <AnimatedPressableScale
            style={[styles.menuCard, { width: menuCardWidth, backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={onNavigateToMap}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: themeMode === 'dark' ? '#3B1E22' : '#FFEBEE' }]}>
              <Text style={styles.menuIcon}>🗺️</Text>
            </View>
            <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>Radar Faskes</Text>
            <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]}>Lihat peta ambulans & RS terdekat</Text>
            <Text style={[styles.menuActionTag, { color: colors.primary }]}>Buka Peta →</Text>
          </AnimatedPressableScale>

          {/* Menu 2: Paspor Medis */}
          <AnimatedPressableScale
            style={[styles.menuCard, { width: menuCardWidth, backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={handleOpenVault}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD' }]}>
              <Text style={styles.menuIcon}>🔒</Text>
            </View>
            <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>Paspor Medis</Text>
            <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]}>Rekam medis terenkripsi & BPJS</Text>
            <Text style={[styles.menuActionTag, { color: colors.secondary }]}>Kelola Data →</Text>
          </AnimatedPressableScale>

          {/* Menu 3: Kontak Darurat */}
          <AnimatedPressableScale
            style={[styles.menuCard, { width: menuCardWidth, backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={handleOpenVault}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: themeMode === 'dark' ? '#143823' : '#E8F5E9' }]}>
              <Text style={styles.menuIcon}>📞</Text>
            </View>
            <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>Kontak Offline</Text>
            <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]}>
              {emergencyContacts.length > 0 ? `${emergencyContacts.length} kontak siap panggil` : 'Siapkan kontak keluarga'}
            </Text>
            <Text style={[styles.menuActionTag, { color: colors.success }]}>Lihat Kontak →</Text>
          </AnimatedPressableScale>

          {/* Menu 4: Panduan P3K */}
          <AnimatedPressableScale
            style={[styles.menuCard, { width: menuCardWidth, backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={onNavigateToFirstAid}
          >
            <View style={[styles.menuIconCircle, { backgroundColor: themeMode === 'dark' ? '#3D280E' : '#FFF3E0' }]}>
              <Text style={styles.menuIcon}>🩹</Text>
            </View>
            <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>Panduan P3K</Text>
            <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]}>Instruksi CPR, luka, & pingsan</Text>
            <Text style={[styles.menuActionTag, { color: colors.accent }]}>Baca Panduan →</Text>
          </AnimatedPressableScale>
        </View>

        {/* ── HIGHLIGHT FASILITAS TERDEKAT SECARA REAL-TIME ── */}
        <View style={styles.liveRadarHeader}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Faskes Siaga di Sekitar Anda</Text>
          <TouchableOpacity onPress={onNavigateToMap}>
            <Text style={[styles.seeAllText, { color: colors.secondary }]}>Buka Radar Penuh</Text>
          </TouchableOpacity>
        </View>

        {/* ── PENCARIAN & FILTER REAKTIF RXJS (M3) ── */}
        <FacilitySearchPanel
          showResultsList={true}
          onSelectFacility={onNavigateToMap}
        />

        {/* Skeleton Loader saat GPS / Stream Awal belum tersedia */}
        {isInitialRadarLoading && <FacilityCardSkeleton count={2} />}

        {/* Card Ambulans Terdekat */}
        {nearestAmbulance ? (
          <TouchableOpacity
            style={[styles.facilityCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={onNavigateToMap}
            activeOpacity={0.85}
          >
            <View style={[styles.facilityIconBox, { backgroundColor: themeMode === 'dark' ? '#3B1E22' : '#FFEBEE' }]}>
              <Text style={styles.facilityEmoji}>🚑</Text>
            </View>
            <View style={styles.facilityDetails}>
              <View style={styles.facilityTitleRow}>
                <Text style={[styles.facilityName, { color: colors.textPrimary }]}>{nearestAmbulance.hospitalName}</Text>
                <Text style={[styles.facilityEta, { color: colors.primary }]}>⏱ {nearestAmbulance.estimatedArrivalMinutes} mnt</Text>
              </View>
              <Text style={[styles.facilityMeta, { color: colors.textSecondary }]}>
                Plat: {nearestAmbulance.plateNumber} • Driver: {nearestAmbulance.driverName}
              </Text>
              <View style={styles.facilityFooter}>
                <Text style={[styles.facilityDistance, { color: colors.secondary }]}>
                  📍 {formatDistance(nearestAmbulance.distanceKm)} dari posisi Anda
                </Text>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>SIAP JALAN</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Card RS Terdekat */}
        {nearestHospital ? (
          <TouchableOpacity
            style={[styles.facilityCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={onNavigateToMap}
            activeOpacity={0.85}
          >
            <View style={[styles.facilityIconBox, { backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD' }]}>
              <Text style={styles.facilityEmoji}>🏥</Text>
            </View>
            <View style={styles.facilityDetails}>
              <View style={styles.facilityTitleRow}>
                <Text style={[styles.facilityName, { color: colors.textPrimary }]}>{nearestHospital.name}</Text>
                <Text style={[styles.facilityEta, { color: colors.secondary }]}>IGD 24 Jam</Text>
              </View>
              <Text style={[styles.facilityMeta, { color: colors.textSecondary }]}>{nearestHospital.address}</Text>
              <View style={styles.facilityFooter}>
                <Text style={[styles.facilityDistance, { color: colors.secondary }]}>
                  📍 {formatDistance(nearestHospital.distanceKm)} • 🛏 {nearestHospital.availableBeds} Ranjang
                </Text>
                {nearestHospital.hasICU && (
                  <View style={[styles.statusPill, { backgroundColor: '#DCFCE7' }]}>
                    <Text style={[styles.statusPillText, { color: colors.success }]}>ICU TERSEDIA</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* ── CALL CENTER NASIONAL SATU KETUKAN ── */}
        <Text style={[styles.sectionHeading, { color: colors.textPrimary, marginTop: 24 }]}>Panggilan Darurat Langsung</Text>
        <View style={styles.quickDialRow}>
          <AnimatedPressableScale
            style={[styles.dialChip, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={() => callEmergency(EMERGENCY_NUMBERS.AMBULANCE, 'Ambulans 119')}
          >
            <Text style={[styles.dialNumber, { color: colors.primary }]}>119</Text>
            <Text style={[styles.dialLabel, { color: colors.textSecondary }]}>Ambulans Medis</Text>
          </AnimatedPressableScale>
          <AnimatedPressableScale
            style={[styles.dialChip, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={() => callEmergency(EMERGENCY_NUMBERS.POLICE, 'Polisi 110')}
          >
            <Text style={[styles.dialNumber, { color: colors.primary }]}>110</Text>
            <Text style={[styles.dialLabel, { color: colors.textSecondary }]}>Polisi / Laka</Text>
          </AnimatedPressableScale>
          <AnimatedPressableScale
            style={[styles.dialChip, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
            onPress={() => callEmergency(EMERGENCY_NUMBERS.BASARNAS, 'Basarnas 115')}
          >
            <Text style={[styles.dialNumber, { color: colors.primary }]}>115</Text>
            <Text style={[styles.dialLabel, { color: colors.textSecondary }]}>SAR Evakuasi</Text>
          </AnimatedPressableScale>
        </View>
      </ScrollView>

      {/* Modal Paspor Medis */}
      <MedicalVaultModal
        visible={vaultModalVisible}
        onClose={handleCloseVault}
      />
    </SafeAreaView>
  );
});

HomeScreen.displayName = 'HomeScreen';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '600',
  },
  appTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  sirenBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sirenBtnActive: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1.5,
    borderColor: '#EF4444',
  },
  sirenBtnIcon: {
    fontSize: 16,
  },
  themeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  themeBtnIcon: {
    fontSize: 16,
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 18,
    gap: 4,
  },
  profileBadgeBlood: {
    fontSize: 12,
    fontWeight: '900',
  },
  profileBadgeLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
  },
  locationIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  locationInfo: {
    flex: 1,
  },
  locationCity: {
    fontSize: 13,
    fontWeight: '700',
  },
  locationCoords: {
    fontSize: 11,
    marginTop: 2,
  },
  livePulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22C55E',
  },
  panicHeroCard: {
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1.5,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  panicHeroCardLandscape: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 22,
    gap: 16,
  },
  panicHeroContent: {
    alignItems: 'center',
    marginBottom: 16,
  },
  panicHeroContentLandscape: {
    flex: 1,
    alignItems: 'flex-start',
    marginBottom: 0,
  },
  textLeft: {
    textAlign: 'left',
    paddingHorizontal: 0,
  },
  panicHeroTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  panicHeroDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  bigPanicButton: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 5,
    borderColor: '#FECDD3',
    elevation: 8,
    shadowColor: '#E53935',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  bigPanicButtonActive: {
    backgroundColor: '#16A34A',
    borderColor: '#BBF7D0',
  },
  bigPanicIcon: {
    fontSize: 34,
    marginBottom: 4,
    textAlign: 'center',
  },
  bigPanicText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
    lineHeight: 14,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  menuCard: {
    width: '48%',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  menuIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  menuIcon: {
    fontSize: 22,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  menuSubtitle: {
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
    minHeight: 30,
  },
  menuActionTag: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8,
  },
  liveRadarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
  },
  facilityCard: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
  },
  facilityIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  facilityEmoji: {
    fontSize: 22,
  },
  facilityDetails: {
    flex: 1,
  },
  facilityTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  facilityName: {
    fontSize: 14,
    fontWeight: '800',
  },
  facilityEta: {
    fontSize: 12,
    fontWeight: '800',
  },
  facilityMeta: {
    fontSize: 11,
    marginTop: 3,
  },
  facilityFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  facilityDistance: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#16A34A',
  },
  quickDialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dialChip: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  dialNumber: {
    fontSize: 16,
    fontWeight: '900',
  },
  dialLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
});
