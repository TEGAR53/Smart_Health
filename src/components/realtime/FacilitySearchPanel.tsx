// ============================================================
// src/components/realtime/FacilitySearchPanel.tsx
// Komponen Pencarian & Filter Reaktif berbasis RxJS Pipeline
// (debounceTime + distinctUntilChanged + switchMap)
// Milestone 3: Deliverable #1
// ============================================================

import React, { memo, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useAppStore, selectThemeMode } from '../../store/locationStore';
import { DARK_THEME, LIGHT_THEME } from '../../constants';
import { FacilityFilterType, AmbulanceUnit, Hospital } from '../../types';
import { formatDistance } from '../../utils/haversine';
import { useReactiveFacilitySearch } from '../../hooks/useReactiveFacilitySearch';

interface FilterChipItem {
  key: FacilityFilterType;
  label: string;
}

const FILTER_OPTIONS: FilterChipItem[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'AVAILABLE_AMBULANCE', label: '🚑 Ambulans Siaga' },
  { key: 'ICU_ONLY', label: '🏥 Ada ICU' },
  { key: 'TRAUMA_ONLY', label: '🩹 Trauma Center' },
  { key: 'GEOFENCE_ONLY', label: '📍 Radius 5 km' },
];

interface FacilitySearchPanelProps {
  showResultsList?: boolean;
  onSelectFacility?: () => void;
  onSelectHospital?: (hospital: Hospital) => void;
  onSelectAmbulance?: (ambulance: AmbulanceUnit) => void;
}

export const FacilitySearchPanel: React.FC<FacilitySearchPanelProps> = memo(({
  showResultsList = true,
  onSelectFacility,
  onSelectHospital,
  onSelectAmbulance,
}) => {
  const themeMode = useAppStore(selectThemeMode);
  const colors = useMemo(
    () => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME),
    [themeMode]
  );

  const {
    query,
    filter,
    setQuery,
    setFilter,
    filteredAmbulances,
    filteredHospitals,
    totalMatches,
    isSearching,
    dataSource,
  } = useReactiveFacilitySearch(250);

  return (
    <View style={styles.wrapper}>
      {/* Search Input Bar */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.surfaceCard, borderColor: colors.border },
        ]}
      >
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Cari RS se-Indonesia (mis. UMM, RSSA, RSCM, Malang)..."
          placeholderTextColor={colors.textDisabled}
          accessibilityLabel="Cari fasilitas kesehatan atau ambulans"
        />
        {isSearching && (
          <ActivityIndicator size="small" color={colors.primary} style={styles.loader} />
        )}
        {query.length > 0 && (
          <TouchableOpacity
            onPress={() => setQuery('')}
            style={[styles.clearBtn, { backgroundColor: colors.inputBg }]}
            accessibilityLabel="Bersihkan pencarian"
          >
            <Text style={[styles.clearBtnText, { color: colors.textSecondary }]}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Chips Row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsContent}
      >
        {FILTER_OPTIONS.map((item) => {
          const isActive = filter === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.chip,
                {
                  backgroundColor: themeMode === 'dark' ? '#1E293B' : '#F1F5F9',
                  borderColor: colors.border,
                },
                isActive && {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                },
              ]}
              onPress={() => setFilter(item.key)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: colors.textSecondary },
                  isActive && { color: '#FFFFFF', fontWeight: '800' },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* RxJS Pipeline Telemetry Tag */}
      <View style={styles.pipelineMetaRow}>
        <Text style={[styles.pipelineMetaText, { color: colors.textSecondary }]}>
          ⚡ RxJS Pipeline • {totalMatches} hasil cocok
        </Text>
        <Text
          style={[
            styles.sourceBadge,
            {
              color: dataSource === 'OFFLINE_CACHE' ? colors.warning : colors.success,
              backgroundColor:
                dataSource === 'OFFLINE_CACHE'
                  ? themeMode === 'dark'
                    ? '#3B2810'
                    : '#FFF7ED'
                  : themeMode === 'dark'
                  ? '#122E1E'
                  : '#DCFCE7',
            },
          ]}
        >
          {dataSource === 'OFFLINE_CACHE' ? 'CACHE OFFLINE' : 'STREAM AKTIF'}
        </Text>
      </View>

      {/* Optional Inline Filtered Results (digunakan di Beranda) */}
      {showResultsList && (
        <View style={styles.resultsContainer}>
          {totalMatches === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surfaceCard, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Tidak ada faskes/ambulans yang cocok
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Coba ubah kata kunci pencarian atau pilih filter &quot;Semua&quot;.
              </Text>
            </View>
          ) : (
            <>
              {filteredHospitals.slice(0, 6).map((hosp: Hospital) => (
                <TouchableOpacity
                  key={hosp.id}
                  style={[
                    styles.resultCard,
                    { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                  ]}
                  onPress={() => {
                    onSelectHospital?.(hosp);
                    onSelectFacility?.();
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.resultTop}>
                    <Text style={[styles.resultTitle, { color: colors.textPrimary }]}>
                      🏥 {hosp.name}
                    </Text>
                    <Text style={[styles.resultDistance, { color: colors.secondary }]}>
                      {formatDistance(hosp.distanceKm)}
                    </Text>
                  </View>
                  <Text style={[styles.resultSub, { color: colors.textSecondary }]}>
                    {hosp.city ? `${hosp.city}, ${hosp.province} • ` : ''}
                    {hosp.address} • 🛏 {hosp.availableBeds} bed
                  </Text>
                </TouchableOpacity>
              ))}

              {filteredAmbulances.slice(0, 2).map((amb: AmbulanceUnit) => (
                <TouchableOpacity
                  key={amb.id}
                  style={[
                    styles.resultCard,
                    { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                  ]}
                  onPress={() => {
                    onSelectAmbulance?.(amb);
                    onSelectFacility?.();
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.resultTop}>
                    <Text style={[styles.resultTitle, { color: colors.textPrimary }]}>
                      🚑 {amb.hospitalName} ({amb.plateNumber})
                    </Text>
                    <Text style={[styles.resultDistance, { color: colors.primary }]}>
                      ⏱ {amb.estimatedArrivalMinutes} mnt
                    </Text>
                  </View>
                  <Text style={[styles.resultSub, { color: colors.textSecondary }]}>
                    Pengemudi: {amb.driverName} • {amb.status} •{' '}
                    {formatDistance(amb.distanceKm)}
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </View>
      )}

      {/* Quick-Jump Dropdown di Radar Peta saat mengetik query */}
      {!showResultsList && query.trim().length > 0 && filteredHospitals.length > 0 && (
        <View
          style={[
            styles.quickJumpBox,
            { backgroundColor: colors.surfaceCard, borderColor: colors.border },
          ]}
        >
          {filteredHospitals.slice(0, 4).map((hosp: Hospital) => (
            <TouchableOpacity
              key={hosp.id}
              style={[styles.quickJumpRow, { borderBottomColor: colors.border }]}
              onPress={() => {
                onSelectHospital?.(hosp);
                onSelectFacility?.();
              }}
              activeOpacity={0.75}
            >
              <Text
                style={[styles.quickJumpName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                🏥 {hosp.name}
              </Text>
              <Text style={[styles.quickJumpMeta, { color: colors.secondary }]}>
                {hosp.city ?? 'Indonesia'} • {formatDistance(hosp.distanceKm)} →
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
});

FacilitySearchPanel.displayName = 'FacilitySearchPanel';

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
  },
  loader: {
    marginHorizontal: 6,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipsScroll: {
    marginBottom: 8,
  },
  chipsContent: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pipelineMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pipelineMetaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  sourceBadge: {
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  resultsContainer: {
    gap: 8,
  },
  resultCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  resultTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  resultTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  resultDistance: {
    fontSize: 12,
    fontWeight: '800',
  },
  resultSub: {
    fontSize: 11,
    marginTop: 4,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
  },
  quickJumpBox: {
    borderWidth: 1,
    borderRadius: 10,
    marginTop: 4,
    overflow: 'hidden',
  },
  quickJumpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    gap: 8,
  },
  quickJumpName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  quickJumpMeta: {
    fontSize: 11,
    fontWeight: '700',
  },
});

export default FacilitySearchPanel;
