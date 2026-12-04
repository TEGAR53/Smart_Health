// ============================================================
// src/screens/FirstAidScreen.tsx
// Layar Panduan Pertolongan Pertama Pada Kecelakaan (P3K)
// Mendukung Dynamic Light & Dark Mode
// ============================================================

import React, { memo, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LIGHT_THEME, DARK_THEME } from '../constants';
import { useAppStore } from '../store/locationStore';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { AnimatedPressableScale, FadeInCard } from '../components/ui/AnimatedInteractions';

interface FirstAidGuide {
  id: string;
  title: string;
  category: string;
  icon: string;
  urgency: 'KRITIS' | 'TINGGI' | 'SEDANG';
  steps: string[];
  warning: string;
}

const FIRST_AID_DATA: FirstAidGuide[] = [
  {
    id: 'cpr',
    title: 'Resusitasi Jantung Paru (RJP / CPR)',
    category: 'Henti Jantung & Napas',
    icon: '🫀',
    urgency: 'KRITIS',
    steps: [
      'Periksa respon korban dengan menepuk bahu dan memanggil namanya.',
      'Segera hubungi 119 atau aktifkan Panic Button di aplikasi.',
      'Posisikan korban terlentang di atas permukaan yang keras dan datar.',
      'Letakkan tumit salah satu tangan di tengah dada korban, kunci dengan tangan lainnya.',
      'Lakukan kompresi dada sedalam 5-6 cm dengan ritme 100-120 kali per menit.',
      'Lanjutkan terus sampai paramedis datang atau korban mulai bergerak sadar.',
    ],
    warning: 'Jangan berhenti kompresi dada lebih dari 10 detik kecuali korban telah sadar.',
  },
  {
    id: 'bleeding',
    title: 'Pendarahan Parah & Luka Terbuka',
    category: 'Trauma Fisik',
    icon: '🩸',
    urgency: 'KRITIS',
    steps: [
      'Gunakan sarung tangan atau kain bersih untuk menekan langsung pada luka.',
      'Tekan dengan kuat menggunakan perban atau kain steril tanpa henti.',
      'Jika pendarahan di tangan atau kaki, posisikan bagian luka lebih tinggi dari jantung jika tidak patah tulang.',
      'Bila darah menembus kain, jangan lepas kain pertama; lapisi dengan kain tambahan di atasnya.',
      'Tenangkan korban agar detak jantung dan tekanan darah tidak semakin melonjak.',
    ],
    warning: 'Jangan mencabut benda asing yang menancap di luka karena dapat memicu pendarahan masif.',
  },
  {
    id: 'choking',
    title: 'Tersedak (Manuver Heimlich)',
    category: 'Jalan Napas Terbakar / Tertutup',
    icon: '😮‍💨',
    urgency: 'KRITIS',
    steps: [
      'Tanyakan "Apakah Anda tersedak?" Jika tidak bisa bicara, segera bertindak.',
      'Berdiri di belakang korban, lingkarkan lengan Anda di pinggangnya.',
      'Kepalkan satu tangan tepat di atas pusar dan di bawah tulang dada korban.',
      'Genggam kepalan dengan tangan lain, lalu dorong ke dalam dan ke atas dengan cepat dan kuat.',
      'Ulangi dorongan perut sampai sumbatan keluar dari tenggorokan.',
    ],
    warning: 'Untuk bayi di bawah 1 tahun, gunakan metode tepukan punggung dan kompresi dada dua jari.',
  },
  {
    id: 'burn',
    title: 'Luka Bakar Panas / Api',
    category: 'Luka Bakar',
    icon: '🔥',
    urgency: 'SEDANG',
    steps: [
      'Alirkan air bersih mengalir bersuhu ruang selama 10-20 menit pada area luka bakar.',
      'Lepaskan perhiasan atau pakaian ketat di sekitar luka sebelum area membengkak.',
      'Tutup luka dengan kain steril yang bersih dan tidak menempel.',
      'Jaga kehangatan korban dengan selimut untuk mencegah syok hipotermia.',
    ],
    warning: 'DILARANG menggunakan es batu, pasta gigi, odol, minyak, atau mentega pada luka bakar!',
  },
];

export const FirstAidScreen: React.FC = memo(() => {
  const [selectedGuide, setSelectedGuide] = useState<FirstAidGuide>(FIRST_AID_DATA[0]);

  const themeMode = useAppStore((s) => s.themeMode);
  const colors = useMemo(
    () => (themeMode === 'dark' ? DARK_THEME : LIGHT_THEME),
    [themeMode]
  );
  const { isLandscape, horizontalPadding } = useResponsiveLayout();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { backgroundColor: colors.headerBg, borderBottomColor: colors.border, paddingHorizontal: horizontalPadding }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>🩹 Panduan Pertolongan Pertama (P3K)</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Instruksi medis darurat saat menunggu ambulans tiba</Text>
      </View>

      {/* Category Horizontal Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.chipRow, { backgroundColor: colors.headerBg }]}
        contentContainerStyle={[styles.chipContent, { paddingHorizontal: horizontalPadding }]}
      >
        {FIRST_AID_DATA.map((item) => {
          const isActive = selectedGuide.id === item.id;
          return (
            <AnimatedPressableScale
              key={item.id}
              style={[
                styles.chip,
                { backgroundColor: themeMode === 'dark' ? '#334155' : '#F1F5F9' },
                isActive && { backgroundColor: colors.primary }
              ]}
              onPress={() => setSelectedGuide(item)}
            >
              <Text style={styles.chipIcon}>{item.icon}</Text>
              <Text style={[
                styles.chipText,
                { color: colors.textSecondary },
                isActive && { color: '#FFFFFF', fontWeight: '800' }
              ]}>
                {item.title.split(' ')[0]} {item.title.split(' ')[1] || ''}
              </Text>
            </AnimatedPressableScale>
          );
        })}
      </ScrollView>

      {/* Guide Detail Card */}
      <ScrollView
        style={styles.detailScroll}
        contentContainerStyle={[styles.detailContent, { paddingHorizontal: horizontalPadding }]}
      >
        <View style={[styles.cardHeader, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
          <View style={[styles.cardIconBox, { backgroundColor: themeMode === 'dark' ? '#3B1E22' : '#FFEBEE' }]}>
            <Text style={styles.cardIcon}>{selectedGuide.icon}</Text>
          </View>
          <View style={styles.cardTitleBox}>
            <Text style={[styles.cardCategory, { color: colors.secondary }]}>{selectedGuide.category}</Text>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{selectedGuide.title}</Text>
          </View>
          <View style={[styles.urgencyBadge, { backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FEE2E2' }]}>
            <Text style={[styles.urgencyText, { color: colors.danger }]}>{selectedGuide.urgency}</Text>
          </View>
        </View>

        {/* Warning Box */}
        <View style={[
          styles.warningBox,
          {
            backgroundColor: themeMode === 'dark' ? '#2A1215' : '#FEF2F2',
            borderLeftColor: colors.danger
          }
        ]}>
          <Text style={[styles.warningTitle, { color: colors.danger }]}>⚠️ PERINGATAN KRITIS:</Text>
          <Text style={[styles.warningDesc, { color: themeMode === 'dark' ? '#FCA5A5' : '#991B1B' }]}>
            {selectedGuide.warning}
          </Text>
        </View>

        {/* Steps (1 kolom di Portrait, 2 kolom responsif di Landscape/Tablet) */}
        <Text style={[styles.stepsHeading, { color: colors.textPrimary }]}>Langkah Penanganan Lapangan:</Text>
        <View style={isLandscape ? styles.stepsGridLandscape : undefined}>
          {selectedGuide.steps.map((step, idx) => (
            <FadeInCard
              key={`${selectedGuide.id}-step-${idx}`}
              delayIndex={idx}
              style={[
                styles.stepItem,
                isLandscape && styles.stepItemLandscape,
                { backgroundColor: colors.surfaceCard, borderColor: colors.border },
              ]}
            >
              <View style={[styles.stepNumberBadge, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumberText}>{idx + 1}</Text>
              </View>
              <Text style={[styles.stepDesc, { color: colors.textPrimary }]}>{step}</Text>
            </FadeInCard>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
});

FirstAidScreen.displayName = 'FirstAidScreen';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  chipRow: {
    maxHeight: 56,
  },
  chipContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  chipIcon: {
    fontSize: 14,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  detailScroll: {
    flex: 1,
  },
  detailContent: {
    padding: 16,
    paddingBottom: 40,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
  cardIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardIcon: {
    fontSize: 24,
  },
  cardTitleBox: {
    flex: 1,
  },
  cardCategory: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  urgencyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  urgencyText: {
    fontSize: 10,
    fontWeight: '900',
  },
  warningBox: {
    borderLeftWidth: 4,
    padding: 14,
    borderRadius: 10,
    marginBottom: 20,
  },
  warningTitle: {
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 4,
  },
  warningDesc: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  stepsHeading: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 14,
  },
  stepsGridLandscape: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepItem: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
  },
  stepItemLandscape: {
    width: '48.8%',
  },
  stepNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  stepDesc: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
});
