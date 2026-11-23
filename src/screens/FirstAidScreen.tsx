// ============================================================
// src/screens/FirstAidScreen.tsx
// Layar Panduan Pertolongan Pertama Pada Kecelakaan (P3K)
// Akses cepat offline untuk penanganan darurat di lapangan
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants';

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
      'Lakukan kompresi dada sedalam 5-6 cm dengan ritme 100-120 kali per menit (sesuai irama lagu Stayin Alive).',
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
      'Tutup luka dengan kain atau plastik cling wrap bersih yang steril dan tidak menempel.',
      'Jaga kehangatan korban dengan selimut untuk mencegah syok hipotermia.',
    ],
    warning: 'DILARANG menggunakan es batu, pasta gigi, odol, minyak, atau mentega pada luka bakar!',
  },
];

export const FirstAidScreen: React.FC = () => {
  const [selectedGuide, setSelectedGuide] = useState<FirstAidGuide>(FIRST_AID_DATA[0]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🩹 Panduan Pertolongan Pertama (P3K)</Text>
        <Text style={styles.subtitle}>Instruksi medis darurat saat menunggu ambulans tiba</Text>
      </View>

      {/* Category Horizontal Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chipContent}>
        {FIRST_AID_DATA.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.chip, selectedGuide.id === item.id && styles.chipActive]}
            onPress={() => setSelectedGuide(item)}
          >
            <Text style={styles.chipIcon}>{item.icon}</Text>
            <Text style={[styles.chipText, selectedGuide.id === item.id && styles.chipTextActive]}>
              {item.title.split(' ')[0]} {item.title.split(' ')[1] || ''}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Guide Detail Card */}
      <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent}>
        <View style={styles.cardHeader}>
          <View style={styles.cardIconBox}>
            <Text style={styles.cardIcon}>{selectedGuide.icon}</Text>
          </View>
          <View style={styles.cardTitleBox}>
            <Text style={styles.cardCategory}>{selectedGuide.category}</Text>
            <Text style={styles.cardTitle}>{selectedGuide.title}</Text>
          </View>
          <View style={styles.urgencyBadge}>
            <Text style={styles.urgencyText}>{selectedGuide.urgency}</Text>
          </View>
        </View>

        {/* Warning Box */}
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>⚠️ PERINGATAN KRITIS:</Text>
          <Text style={styles.warningDesc}>{selectedGuide.warning}</Text>
        </View>

        {/* Steps */}
        <Text style={styles.stepsHeading}>Langkah Penanganan Lapangan:</Text>
        {selectedGuide.steps.map((step, idx) => (
          <View key={idx} style={styles.stepItem}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>{idx + 1}</Text>
            </View>
            <Text style={styles.stepDesc}>{step}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  chipRow: {
    maxHeight: 56,
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#F1F5F9',
    gap: 6,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
  },
  chipIcon: {
    fontSize: 14,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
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
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFEBEE',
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
    color: COLORS.secondary,
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  urgencyBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  urgencyText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.danger,
  },
  warningBox: {
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
    padding: 14,
    borderRadius: 10,
    marginBottom: 20,
  },
  warningTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.danger,
    marginBottom: 4,
  },
  warningDesc: {
    fontSize: 13,
    color: '#991B1B',
    lineHeight: 18,
    fontWeight: '500',
  },
  stepsHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 14,
  },
  stepItem: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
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
    color: COLORS.textPrimary,
    lineHeight: 19,
    fontWeight: '500',
  },
});
