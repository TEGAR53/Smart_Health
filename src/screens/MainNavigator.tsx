// ============================================================
// src/screens/MainNavigator.tsx
// Kontainer Navigasi Utama Aplikasi Smart Health
// Bottom Tab Bar: Beranda (Home), Radar Peta (LBS), Brankas Medis, & Panduan P3K
// Mendukung Dynamic Dark & Light Mode Theme
// ============================================================

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeScreen } from './HomeScreen';
import MapScreen from './MapScreen';
import { FirstAidScreen } from './FirstAidScreen';
import { MedicalVaultModal } from '../components/medical/MedicalVaultModal';
import { LIGHT_THEME, DARK_THEME } from '../constants';
import { useAppStore } from '../store/locationStore';
import useLocationTracking from '../hooks/useLocationTracking';
import useRealtimePipeline from '../hooks/useRealtimePipeline';
import useResponsiveLayout from '../hooks/useResponsiveLayout';
import {
  loadSecureEmergencyContacts,
  loadSecureMedicalProfile,
} from '../services/secureStorage';
import { loadDocumentsFromVault } from '../services/fileVault';
import { getCurrentSupabaseUser } from '../services/supabaseClient';

export type TabKey = 'home' | 'map' | 'vault' | 'firstAid';

export const MainNavigator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [vaultModalVisible, setVaultModalVisible] = useState(false);

  const isPanicActive = useAppStore((s) => s.isPanicActive);
  const themeMode = useAppStore((s) => s.themeMode);
  const setTrackingMode = useAppStore((s) => s.setTrackingMode);
  const setMedicalProfile = useAppStore((s) => s.setMedicalProfile);
  const setEmergencyContacts = useAppStore((s) => s.setEmergencyContacts);
  const setMedicalDocuments = useAppStore((s) => s.setMedicalDocuments);
  const setCloudUser = useAppStore((s) => s.setCloudUser);
  const insets = useSafeAreaInsets();
  const { isLandscape } = useResponsiveLayout();
  const colors = useMemo(
    () => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME),
    [themeMode]
  );

  const navigateToMap = useCallback(() => setActiveTab('map'), []);
  const navigateToHome = useCallback(() => setActiveTab('home'), []);
  const navigateToFirstAid = useCallback(() => setActiveTab('firstAid'), []);
  const openVault = useCallback(() => setVaultModalVisible(true), []);
  const closeVault = useCallback(() => setVaultModalVisible(false), []);

  // Jalankan tracking lokasi & real-time RxJS/WebSocket pipeline di root
  // agar tetap aktif saat berpindah tab maupun masuk background
  useLocationTracking();
  useRealtimePipeline();

  useEffect(() => {
    setTrackingMode('NORMAL');

    let isMounted = true;
    // Preload data medis lokal & sesi akun cloud opsional saat boot dengan explicit error catch
    const hydrateOfflineAndAuth = async () => {
      try {
        const [profile, contacts, docs, cloudUser] = await Promise.all([
          loadSecureMedicalProfile(),
          loadSecureEmergencyContacts(),
          loadDocumentsFromVault(),
          getCurrentSupabaseUser(),
        ]);
        if (!isMounted) return;
        if (profile) setMedicalProfile(profile);
        if (contacts.length > 0) setEmergencyContacts(contacts);
        if (docs.length > 0) setMedicalDocuments(docs);
        if (cloudUser) setCloudUser(cloudUser);
      } catch (err) {
        console.warn('[MainNavigator] Gagal memuat data lokal awal:', err);
      }
    };

    void hydrateOfflineAndAuth();
    return () => {
      isMounted = false;
    };
  }, [
    setCloudUser,
    setEmergencyContacts,
    setMedicalDocuments,
    setMedicalProfile,
    setTrackingMode,
  ]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── ACTIVE TAB CONTENT ── */}
      <View style={styles.content}>
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateToMap={navigateToMap}
            onNavigateToVault={openVault}
            onNavigateToFirstAid={navigateToFirstAid}
          />
        )}
        {activeTab === 'map' && <MapScreen />}
        {activeTab === 'firstAid' && <FirstAidScreen />}
      </View>

      {/* ── MODERN BOTTOM NAVIGATION BAR (SafeArea Insets & Landscape Adaptive) ── */}
      <View style={[
        styles.bottomBar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: isLandscape ? Math.max(insets.bottom, 4) : Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 6),
          height: (isLandscape ? 42 : 58) + (isLandscape ? Math.max(insets.bottom, 4) : Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 6)),
          paddingTop: isLandscape ? 4 : 8,
        },
        isPanicActive && { backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FFF8F8', borderTopColor: colors.primary }
      ]}>
        {/* Tab 1: Beranda */}
        <TouchableOpacity
          style={[styles.tabItem, isLandscape && styles.tabItemLandscape]}
          onPress={navigateToHome}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabIcon, isLandscape && styles.tabIconLandscape, activeTab === 'home' && styles.tabIconActive]}>🏠</Text>
          <Text style={[
            styles.tabLabel,
            { color: colors.textSecondary },
            activeTab === 'home' && { color: colors.primary, fontWeight: '800' }
          ]}>
            Beranda
          </Text>
        </TouchableOpacity>

        {/* Tab 2: Radar Peta (LBS) */}
        <TouchableOpacity
          style={[styles.tabItem, isLandscape && styles.tabItemLandscape]}
          onPress={navigateToMap}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabIcon, isLandscape && styles.tabIconLandscape, activeTab === 'map' && styles.tabIconActive]}>🗺️</Text>
          <Text style={[
            styles.tabLabel,
            { color: colors.textSecondary },
            activeTab === 'map' && { color: colors.primary, fontWeight: '800' }
          ]}>
            Radar Peta
          </Text>
        </TouchableOpacity>

        {/* Tab 3: Paspor Medis Terenkripsi */}
        <TouchableOpacity
          style={[styles.tabItem, isLandscape && styles.tabItemLandscape]}
          onPress={openVault}
          activeOpacity={0.7}
        >
          <View style={styles.vaultIconWrapper}>
            <Text style={[styles.tabIcon, isLandscape && styles.tabIconLandscape]}>🛡️</Text>
          </View>
          <Text style={[styles.tabLabel, { color: colors.textSecondary }]}>Paspor Medis</Text>
        </TouchableOpacity>

        {/* Tab 4: Panduan P3K */}
        <TouchableOpacity
          style={[styles.tabItem, isLandscape && styles.tabItemLandscape]}
          onPress={navigateToFirstAid}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabIcon, isLandscape && styles.tabIconLandscape, activeTab === 'firstAid' && styles.tabIconActive]}>🩹</Text>
          <Text style={[
            styles.tabLabel,
            { color: colors.textSecondary },
            activeTab === 'firstAid' && { color: colors.primary, fontWeight: '800' }
          ]}>
            P3K Darurat
          </Text>
        </TouchableOpacity>
      </View>

      {/* Modal Paspor Medis */}
      <MedicalVaultModal
        visible={vaultModalVisible}
        onClose={closeVault}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    height: Platform.OS === 'ios' ? 84 : 64,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 20 : 6,
    paddingTop: 8,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemLandscape: {
    flexDirection: 'row',
    gap: 6,
  },
  tabIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  tabIconLandscape: {
    fontSize: 16,
    marginBottom: 0,
  },
  tabIconActive: {
    transform: [{ scale: 1.15 }],
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  vaultIconWrapper: {
    position: 'relative',
  },
});
