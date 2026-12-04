// ============================================================
// src/components/realtime/RealtimeStatusBanner.tsx
// Indikator Status Real-Time Stream, Background Sync & Offline Fallback
// Milestone 3: Deliverable #2 & #3
// ============================================================

import React, { memo, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import {
  useAppStore,
  selectConnectionStatus,
  selectIsSimulatedOffline,
  selectOfflineQueue,
  selectRealtimeFeedLog,
  selectLastSyncedAt,
  selectThemeMode,
} from '../../store/locationStore';
import { DARK_THEME, LIGHT_THEME } from '../../constants';
import { realtimeStreamManager } from '../../services/realtimeEmergencyStream';

interface RealtimeStatusBannerProps {
  compact?: boolean;
}

export const RealtimeStatusBanner: React.FC<RealtimeStatusBannerProps> = memo(({
  compact = false,
}) => {
  const connectionStatus = useAppStore(selectConnectionStatus);
  const isSimulatedOffline = useAppStore(selectIsSimulatedOffline);
  const offlineQueue = useAppStore(selectOfflineQueue);
  const realtimeFeedLog = useAppStore(selectRealtimeFeedLog);
  const lastSyncedAt = useAppStore(selectLastSyncedAt);
  const setSimulatedOffline = useAppStore((s) => s.setSimulatedOffline);
  const themeMode = useAppStore(selectThemeMode);
  const colors = useMemo(
    () => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME),
    [themeMode]
  );

  const isOffline = connectionStatus === 'OFFLINE_FALLBACK';
  const isReconnecting = connectionStatus === 'RECONNECTING';

  const statusConfig = useMemo(() => {
    if (isOffline) {
      return {
        dotColor: colors.warning,
        bg: themeMode === 'dark' ? '#3B2810' : '#FFF7ED',
        border: colors.warning,
        title: '🟠 OFFLINE FALLBACK AKTIF',
        sub: 'Menampilkan cache faskes lokal & antrean SOS aman.',
      };
    }
    if (isReconnecting) {
      return {
        dotColor: colors.accent,
        bg: themeMode === 'dark' ? '#2E2610' : '#FEFCE8',
        border: colors.accent,
        title: '🟡 MENYAMBUNG ULANG STREAM...',
        sub: 'Memulihkan koneksi real-time & menyinkronkan antrean.',
      };
    }
    return {
      dotColor: colors.success,
      bg: themeMode === 'dark' ? '#122E1E' : '#F0FDF4',
      border: colors.success,
      title: '🟢 LIVE STREAM REAL-TIME',
      sub: realtimeFeedLog || 'Pembaruan posisi ambulans & bed IGD aktif.',
    };
  }, [colors, isOffline, isReconnecting, realtimeFeedLog, themeMode]);

  const handleToggleOfflineDemo = useCallback(async () => {
    const nextOffline = !isSimulatedOffline;
    setSimulatedOffline(nextOffline);
    await realtimeStreamManager.setOfflineSimulation(nextOffline);
  }, [isSimulatedOffline, setSimulatedOffline]);

  const formattedSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '--:--:--';

  return (
    <View
      style={[
        styles.container,
        compact && styles.containerCompact,
        {
          backgroundColor: statusConfig.bg,
          borderColor: statusConfig.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleCol}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {statusConfig.title}
          </Text>
          {!compact && (
            <Text
              style={[styles.subtitle, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {statusConfig.sub}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.toggleBtn,
            {
              backgroundColor: isOffline ? colors.success : colors.surfaceCard,
              borderColor: isOffline ? colors.success : colors.border,
            },
          ]}
          onPress={handleToggleOfflineDemo}
          activeOpacity={0.75}
          accessibilityLabel={
            isOffline ? 'Pulihkan koneksi online' : 'Uji mode offline fallback'
          }
        >
          <Text
            style={[
              styles.toggleBtnText,
              { color: isOffline ? '#FFFFFF' : colors.textPrimary },
            ]}
          >
            {isOffline ? '⚡ Online' : '📡 Uji Offline'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.metaRow}>
        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
          🕒 Sinkron terakhir: {formattedSync}
        </Text>

        {offlineQueue.length > 0 && (
          <View
            style={[
              styles.queueBadge,
              { backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FEE2E2' },
            ]}
          >
            <Text style={[styles.queueBadgeText, { color: colors.danger }]}>
              ⏳ {offlineQueue.length} event tertunda
            </Text>
          </View>
        )}
      </View>
    </View>
  );
});

RealtimeStatusBanner.displayName = 'RealtimeStatusBanner';

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  containerCompact: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  toggleBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    flexWrap: 'wrap',
    gap: 6,
  },
  metaText: {
    fontSize: 10,
    fontWeight: '600',
  },
  queueBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  queueBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
});

export default RealtimeStatusBanner;
