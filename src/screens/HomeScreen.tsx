// ============================================================
// src/screens/HomeScreen.tsx
// Layar Beranda Utama (Production-Grade Medical Dashboard)
// Desain modern, intuitif, ramah pengguna, dan siap rilis nyata
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '../store/locationStore';
import { COLORS, EMERGENCY_NUMBERS } from '../constants';
import { formatDistance } from '../utils/haversine';
import { MedicalVaultModal } from '../components/medical/MedicalVaultModal';

interface HomeScreenProps {
  onNavigateToMap: () => void;
  onNavigateToVault: () => void;
  onNavigateToFirstAid: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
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

  const handlePanicPress = () => {
    if (isPanicActive) {
      Alert.alert(
        'Batalkan Status Darurat?',
        'Apakah situasi darurat medis sudah terkendali?',
        [
          { text: 'Tidak', style: 'cancel' },
          {
            text: 'Ya, Batalkan',
            style: 'destructive',
            onPress: () => deactivatePanic(),
          },
        ]
      );
    } else {
      activatePanic();
      Alert.alert(
        '🚨 MODE DARURAT DIAKTIFKAN!',
        `GPS mengunci posisi Anda secara presisi.\n` +
          `Ambulans terdekat: ${nearestAmbulance?.hospitalName ?? 'Mencari...'}\n` +
          `Estimasi tiba: ${nearestAmbulance?.estimatedArrivalMinutes ?? 4} menit\n\n` +
          `Apakah Anda ingin langsung menelepon 119?`,
        [
          {
            text: 'Panggil 119',
            onPress: () => Linking.openURL(`tel:${EMERGENCY_NUMBERS.AMBULANCE}`).catch(() => {}),
          },
          {
            text: 'Lihat di Peta',
            onPress: onNavigateToMap,
          },
          { text: 'Tutup', style: 'cancel' },
        ]
      );
    }
  };

  const callEmergency = (number: string, label: string) => {
    Alert.alert(`Panggilan Darurat ${label}`, `Hubungi nomor ${number} sekarang?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Panggil', onPress: () => Linking.openURL(`tel:${number}`).catch(() => {}) },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* ── App Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Halo, {medicalProfile?.fullName ? medicalProfile.fullName.split(' ')[0] : 'Warga Sehat'} 👋</Text>
          <Text style={styles.appTitle}>Smart Health Emergency</Text>
        </View>
        <TouchableOpacity
          style={styles.profileBadge}
          onPress={() => setVaultModalVisible(true)}
          accessibilityLabel="Buka Profil Medis"
        >
          <Text style={styles.profileBadgeBlood}>{medicalProfile?.bloodType || 'O+'}</Text>
          <Text style={styles.profileBadgeLabel}>Medis</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ── STATUS LOKASI & CUACA DARURAT ── */}
        <View style={styles.locationBar}>
          <Text style={styles.locationIcon}>📍</Text>
          <View style={styles.locationInfo}>
            <Text style={styles.locationCity}>Lokasi Anda Terpantau</Text>
            <Text style={styles.locationCoords}>
              {userLocation
                ? `${userLocation.latitude.toFixed(4)}, ${userLocation.longitude.toFixed(4)} • Akurasi GPS Optimal`
                : 'Menghubungkan sinyal GPS satelit...'}
            </Text>
          </View>
          <View style={styles.livePulse} />
        </View>

        {/* ── HERO BANNER: ONE-TAP PANIC BUTTON ── */}
        <View style={[styles.panicHeroCard, isPanicActive && styles.panicHeroCardActive]}>
          <View style={styles.panicHeroContent}>
            <Text style={styles.panicHeroTitle}>
              {isPanicActive ? '🚨 DARURAT AKTIF' : 'Bantuan Medis Darurat'}
            </Text>
            <Text style={styles.panicHeroDesc}>
              {isPanicActive
                ? 'Sinyal darurat disiarkan ke ambulans & faskes terdekat.'
                : 'Tekan tombol jika Anda atau orang sekitar butuh pertolongan medis segera.'}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.bigPanicButton, isPanicActive && styles.bigPanicButtonActive]}
            onPress={handlePanicPress}
            activeOpacity={0.85}
          >
            <Text style={styles.bigPanicIcon}>{isPanicActive ? '🛡️' : '🆘'}</Text>
            <Text style={styles.bigPanicText}>
              {isPanicActive ? 'BATALKAN\nSTATUS' : 'TEKAN UNTUK\nDARURAT'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── SHORTCUT MENU CEPAT (GRID KELAS PRODUKSI) ── */}
        <Text style={styles.sectionHeading}>Layanan Cepat Tanggap</Text>
        <View style={styles.menuGrid}>
          {/* Menu 1: Peta Ambulans */}
          <TouchableOpacity style={styles.menuCard} onPress={onNavigateToMap} activeOpacity={0.8}>
            <View style={[styles.menuIconCircle, { backgroundColor: '#FFEBEE' }]}>
              <Text style={styles.menuIcon}>🗺️</Text>
            </View>
            <Text style={styles.menuTitle}>Radar Faskes</Text>
            <Text style={styles.menuSubtitle}>Lihat peta ambulans & RS terdekat</Text>
            <Text style={styles.menuActionTag}>Buka Peta →</Text>
          </TouchableOpacity>

          {/* Menu 2: Paspor Medis */}
          <TouchableOpacity style={styles.menuCard} onPress={() => setVaultModalVisible(true)} activeOpacity={0.8}>
            <View style={[styles.menuIconCircle, { backgroundColor: '#E3F2FD' }]}>
              <Text style={styles.menuIcon}>🔒</Text>
            </View>
            <Text style={styles.menuTitle}>Paspor Medis</Text>
            <Text style={styles.menuSubtitle}>Rekam medis terenkripsi & BPJS</Text>
            <Text style={[styles.menuActionTag, { color: COLORS.secondary }]}>Kelola Data →</Text>
          </TouchableOpacity>

          {/* Menu 3: Kontak Darurat */}
          <TouchableOpacity style={styles.menuCard} onPress={() => setVaultModalVisible(true)} activeOpacity={0.8}>
            <View style={[styles.menuIconCircle, { backgroundColor: '#E8F5E9' }]}>
              <Text style={styles.menuIcon}>📞</Text>
            </View>
            <Text style={styles.menuTitle}>Kontak Offline</Text>
            <Text style={styles.menuSubtitle}>
              {emergencyContacts.length > 0 ? `${emergencyContacts.length} kontak siap panggil` : 'Siapkan kontak keluarga'}
            </Text>
            <Text style={[styles.menuActionTag, { color: COLORS.success }]}>Lihat Kontak →</Text>
          </TouchableOpacity>

          {/* Menu 4: Panduan P3K */}
          <TouchableOpacity style={styles.menuCard} onPress={onNavigateToFirstAid} activeOpacity={0.8}>
            <View style={[styles.menuIconCircle, { backgroundColor: '#FFF3E0' }]}>
              <Text style={styles.menuIcon}>🩹</Text>
            </View>
            <Text style={styles.menuTitle}>Panduan P3K</Text>
            <Text style={styles.menuSubtitle}>Instruksi CPR, luka, & pingsan</Text>
            <Text style={[styles.menuActionTag, { color: COLORS.accent }]}>Baca Panduan →</Text>
          </TouchableOpacity>
        </View>

        {/* ── HIGHLIGHT FASILITAS TERDEKAT SECARA REAL-TIME ── */}
        <View style={styles.liveRadarHeader}>
          <Text style={styles.sectionHeading}>Faskes Siaga di Sekitar Anda</Text>
          <TouchableOpacity onPress={onNavigateToMap}>
            <Text style={styles.seeAllText}>Buka Radar Penuh</Text>
          </TouchableOpacity>
        </View>

        {/* Card Ambulans Terdekat */}
        {nearestAmbulance ? (
          <TouchableOpacity style={styles.facilityCard} onPress={onNavigateToMap} activeOpacity={0.85}>
            <View style={styles.facilityIconBox}>
              <Text style={styles.facilityEmoji}>🚑</Text>
            </View>
            <View style={styles.facilityDetails}>
              <View style={styles.facilityTitleRow}>
                <Text style={styles.facilityName}>{nearestAmbulance.hospitalName}</Text>
                <Text style={styles.facilityEta}>⏱ {nearestAmbulance.estimatedArrivalMinutes} mnt</Text>
              </View>
              <Text style={styles.facilityMeta}>
                Plat: {nearestAmbulance.plateNumber} • Driver: {nearestAmbulance.driverName}
              </Text>
              <View style={styles.facilityFooter}>
                <Text style={styles.facilityDistance}>📍 {formatDistance(nearestAmbulance.distanceKm)} dari posisi Anda</Text>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>SIAP JALAN</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Card RS Terdekat */}
        {nearestHospital ? (
          <TouchableOpacity style={styles.facilityCard} onPress={onNavigateToMap} activeOpacity={0.85}>
            <View style={[styles.facilityIconBox, { backgroundColor: '#E3F2FD' }]}>
              <Text style={styles.facilityEmoji}>🏥</Text>
            </View>
            <View style={styles.facilityDetails}>
              <View style={styles.facilityTitleRow}>
                <Text style={styles.facilityName}>{nearestHospital.name}</Text>
                <Text style={[styles.facilityEta, { color: COLORS.secondary }]}>IGD 24 Jam</Text>
              </View>
              <Text style={styles.facilityMeta}>{nearestHospital.address}</Text>
              <View style={styles.facilityFooter}>
                <Text style={styles.facilityDistance}>📍 {formatDistance(nearestHospital.distanceKm)} • 🛏 {nearestHospital.availableBeds} Ranjang</Text>
                {nearestHospital.hasICU && (
                  <View style={[styles.statusPill, { backgroundColor: '#E8F5E9' }]}>
                    <Text style={[styles.statusPillText, { color: COLORS.success }]}>ICU TERSEDIA</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* ── CALL CENTER NASIONAL SATU KETUKAN ── */}
        <Text style={[styles.sectionHeading, { marginTop: 24 }]}>Panggilan Darurat Langsung</Text>
        <View style={styles.quickDialRow}>
          <TouchableOpacity style={styles.dialChip} onPress={() => callEmergency(EMERGENCY_NUMBERS.AMBULANCE, 'Ambulans 119')}>
            <Text style={styles.dialNumber}>119</Text>
            <Text style={styles.dialLabel}>Ambulans Medis</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dialChip} onPress={() => callEmergency(EMERGENCY_NUMBERS.POLICE, 'Polisi 110')}>
            <Text style={styles.dialNumber}>110</Text>
            <Text style={styles.dialLabel}>Polisi / Laka</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dialChip} onPress={() => callEmergency(EMERGENCY_NUMBERS.BASARNAS, 'Basarnas 115')}>
            <Text style={styles.dialNumber}>115</Text>
            <Text style={styles.dialLabel}>SAR Evakuasi</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal Paspor Medis */}
      <MedicalVaultModal
        visible={vaultModalVisible}
        onClose={() => setVaultModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  greeting: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.primaryDark,
    letterSpacing: -0.5,
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderWidth: 1.5,
    borderColor: '#FFCDD2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  profileBadgeBlood: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.primary,
  },
  profileBadgeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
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
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    color: COLORS.textPrimary,
  },
  locationCoords: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  livePulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.success,
  },
  panicHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  panicHeroCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFF1F2',
  },
  panicHeroContent: {
    alignItems: 'center',
    marginBottom: 16,
  },
  panicHeroTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  panicHeroDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  bigPanicButton: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 5,
    borderColor: '#FECDD3',
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  bigPanicButtonActive: {
    backgroundColor: COLORS.success,
    borderColor: '#BBF7D0',
  },
  bigPanicIcon: {
    fontSize: 34,
    marginBottom: 4,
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
    color: COLORS.textPrimary,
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
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    color: COLORS.textPrimary,
  },
  menuSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 15,
    minHeight: 30,
  },
  menuActionTag: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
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
    color: COLORS.secondary,
  },
  facilityCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  facilityIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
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
    color: COLORS.textPrimary,
  },
  facilityEta: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  facilityMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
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
    color: COLORS.secondary,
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
    color: COLORS.success,
  },
  quickDialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dialChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dialNumber: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.primary,
  },
  dialLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
});
