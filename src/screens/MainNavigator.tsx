// ============================================================
// src/screens/MainNavigator.tsx
// Kontainer Navigasi Utama Aplikasi Smart Health
// Bottom Tab Bar: Beranda (Home), Radar Peta (LBS), Brankas Medis, & Panduan P3K
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { HomeScreen } from './HomeScreen';
import MapScreen from './MapScreen';
import { FirstAidScreen } from './FirstAidScreen';
import { MedicalVaultModal } from '../components/medical/MedicalVaultModal';
import { COLORS } from '../constants';
import { useAppStore } from '../store/locationStore';

export type TabKey = 'home' | 'map' | 'vault' | 'firstAid';

export const MainNavigator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [vaultModalVisible, setVaultModalVisible] = useState(false);

  const isPanicActive = useAppStore((s) => s.isPanicActive);

  return (
    <View style={styles.container}>
      {/* ── ACTIVE TAB CONTENT ── */}
      <View style={styles.content}>
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateToMap={() => setActiveTab('map')}
            onNavigateToVault={() => setVaultModalVisible(true)}
            onNavigateToFirstAid={() => setActiveTab('firstAid')}
          />
        )}
        {activeTab === 'map' && <MapScreen />}
        {activeTab === 'firstAid' && <FirstAidScreen />}
      </View>

      {/* ── MODERN BOTTOM NAVIGATION BAR ── */}
      <View style={[styles.bottomBar, isPanicActive && styles.bottomBarPanic]}>
        {/* Tab 1: Beranda */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('home')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabIcon, activeTab === 'home' && styles.tabIconActive]}>🏠</Text>
          <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>
            Beranda
          </Text>
        </TouchableOpacity>

        {/* Tab 2: Radar Peta (LBS) */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('map')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabIcon, activeTab === 'map' && styles.tabIconActive]}>🗺️</Text>
          <Text style={[styles.tabLabel, activeTab === 'map' && styles.tabLabelActive]}>
            Radar Peta
          </Text>
        </TouchableOpacity>

        {/* Tab 3: Paspor Medis Terenkripsi */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setVaultModalVisible(true)}
          activeOpacity={0.7}
        >
          <View style={styles.vaultIconWrapper}>
            <Text style={styles.tabIcon}>🛡️</Text>
          </View>
          <Text style={styles.tabLabel}>Paspor Medis</Text>
        </TouchableOpacity>

        {/* Tab 4: Panduan P3K */}
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('firstAid')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabIcon, activeTab === 'firstAid' && styles.tabIconActive]}>🩹</Text>
          <Text style={[styles.tabLabel, activeTab === 'firstAid' && styles.tabLabelActive]}>
            P3K Darurat
          </Text>
        </TouchableOpacity>
      </View>

      {/* Modal Paspor Medis */}
      <MedicalVaultModal
        visible={vaultModalVisible}
        onClose={() => setVaultModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    height: Platform.OS === 'ios' ? 84 : 64,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingBottom: Platform.OS === 'ios' ? 20 : 6,
    paddingTop: 8,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  bottomBarPanic: {
    borderTopColor: COLORS.primary,
    backgroundColor: '#FFF8F8',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  tabIconActive: {
    transform: [{ scale: 1.15 }],
  },
  tabLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  vaultIconWrapper: {
    position: 'relative',
  },
});
