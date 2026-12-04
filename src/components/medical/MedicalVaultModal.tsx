// ============================================================
// src/components/medical/MedicalVaultModal.tsx
// Modal Rekam Medis Terenkripsi, Kontak Darurat & Brankas Dokumen
// Milestone 2: Offline-First Architecture & Secure Storage
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Image,
  ActivityIndicator,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAppStore } from '../../store/locationStore';
import {
  saveSecureMedicalProfile,
  loadSecureMedicalProfile,
  saveSecureEmergencyContacts,
  loadSecureEmergencyContacts,
} from '../../services/secureStorage';
import {
  saveDocumentToVault,
  loadDocumentsFromVault,
  deleteDocumentFromVault,
} from '../../services/fileVault';
import { requestJustInTimePermission } from '../../services/permissionManager';
import {
  backupMedicalDataToSupabase,
  restoreMedicalDataFromSupabase,
  signInWithSupabase,
  signOutFromSupabase,
  signUpWithSupabase,
} from '../../services/supabaseClient';
import { LIGHT_THEME, DARK_THEME, COLORS } from '../../constants';
import { BloodType, EmergencyContact, MedicalDocument } from '../../types';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { MedicalVaultSkeleton } from '../ui/SkeletonLoader';

export const CATEGORY_MAP: Record<
  MedicalDocument['category'],
  { label: string; icon: string; color: string; bgColor: string }
> = {
  BPJS: { label: 'BPJS Kesehatan', icon: '💳', color: '#1D4ED8', bgColor: '#DBEAFE' },
  KTP: { label: 'KTP Pasien', icon: '🪪', color: '#047857', bgColor: '#D1FAE5' },
  RESEP: { label: 'Resep Obat', icon: '💊', color: '#B45309', bgColor: '#FEF3C7' },
  HASIL_LAB: { label: 'Hasil Laboratorium', icon: '🔬', color: '#6D28D9', bgColor: '#EDE9FE' },
  SURAT_RUJUKAN: { label: 'Surat Rujukan', icon: '📋', color: '#B91C1C', bgColor: '#FEE2E2' },
  LAINNYA: { label: 'Dokumen Medis', icon: '📁', color: '#374151', bgColor: '#F3F4F6' },
};

const formatUploadedDate = (timestamp: number): string => {
  const d = new Date(timestamp);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

interface MedicalVaultModalProps {
  visible: boolean;
  onClose: () => void;
}

export const MedicalVaultModal: React.FC<MedicalVaultModalProps> = ({ visible, onClose }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'contacts' | 'documents' | 'cloud'>('profile');
  const [loading, setLoading] = useState<boolean>(false);

  // Zustand State
  const medicalProfile = useAppStore((s) => s.medicalProfile);
  const setMedicalProfile = useAppStore((s) => s.setMedicalProfile);
  const emergencyContacts = useAppStore((s) => s.emergencyContacts);
  const setEmergencyContacts = useAppStore((s) => s.setEmergencyContacts);
  const addEmergencyContact = useAppStore((s) => s.addEmergencyContact);
  const removeEmergencyContact = useAppStore((s) => s.removeEmergencyContact);
  const medicalDocuments = useAppStore((s) => s.medicalDocuments);
  const setMedicalDocuments = useAppStore((s) => s.setMedicalDocuments);
  const addMedicalDocument = useAppStore((s) => s.addMedicalDocument);
  const removeMedicalDocument = useAppStore((s) => s.removeMedicalDocument);
  const cloudUser = useAppStore((s) => s.cloudUser);
  const setCloudUser = useAppStore((s) => s.setCloudUser);
  const lastCloudBackupAt = useAppStore((s) => s.lastCloudBackupAt);
  const setLastCloudBackupAt = useAppStore((s) => s.setLastCloudBackupAt);
  const themeMode = useAppStore((s) => s.themeMode);
  const colors = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;
  const { modalMaxHeight, modalWidth } = useResponsiveLayout();

  // Form State Cloud Auth Opsional
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState<string>('');
  const [authPassword, setAuthPassword] = useState<string>('');

  // Form State Profil Medis
  const [nik, setNik] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [bloodType, setBloodType] = useState<BloodType>('O+');
  const [allergiesText, setAllergiesText] = useState<string>('');
  const [diseasesText, setDiseasesText] = useState<string>('');
  const [emergencyNotes, setEmergencyNotes] = useState<string>('');

  // Form State Kontak Darurat Baru
  const [contactName, setContactName] = useState<string>('');
  const [contactRelation, setContactRelation] = useState<string>('Keluarga');
  const [contactPhone, setContactPhone] = useState<string>('');

  // Form State Dokumen Medis Scoped Storage
  const [selectedDocCategory, setSelectedDocCategory] = useState<MedicalDocument['category']>('BPJS');
  const [customDocNotes, setCustomDocNotes] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<MedicalDocument | null>(null);

  // Muat data terenkripsi dan berkas lokal saat modal dibuka
  useEffect(() => {
    if (visible) {
      loadInitialData();
    }
  }, [visible]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      // 1. Load Rekam Medis Singkat dari expo-secure-store
      const profile = await loadSecureMedicalProfile();
      if (profile) {
        setMedicalProfile(profile);
        setNik(profile.nik);
        setFullName(profile.fullName);
        setBloodType(profile.bloodType);
        setAllergiesText(profile.allergies.join(', '));
        setDiseasesText(profile.chronicDiseases.join(', '));
        setEmergencyNotes(profile.emergencyNotes);
      } else {
        // Default profil contoh siap pakai jika belum ada
        setNik('3171012345670001');
        setFullName('Budi Pratama');
        setBloodType('O+');
        setAllergiesText('Penisilin, Makanan Laut');
        setDiseasesText('Asma Ringan');
        setEmergencyNotes('Bawa inhaler di saku tas; hubungi keluarga segera.');
      }

      // 2. Load Kontak Darurat Offline-First
      const contacts = await loadSecureEmergencyContacts();
      if (contacts && contacts.length > 0) {
        setEmergencyContacts(contacts);
      } else {
        // Default kontak
        const defaultContacts: EmergencyContact[] = [
          {
            id: 'c-1',
            name: 'dr. Siti Rahmawati',
            relation: 'Dokter Keluarga',
            phoneNumber: '081234567890',
            isPrimary: true,
          },
          {
            id: 'c-2',
            name: 'Ahmad Santoso',
            relation: 'Ayah / Keluarga',
            phoneNumber: '081987654321',
            isPrimary: false,
          },
        ];
        setEmergencyContacts(defaultContacts);
        await saveSecureEmergencyContacts(defaultContacts);
      }

      // 3. Load Dokumen Scoped Storage Sandbox
      const docs = await loadDocumentsFromVault();
      setMedicalDocuments(docs);
    } catch (err) {
      console.error('Gagal memuat secure data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Simpan rekam medis ke Secure Store
  const handleSaveProfile = async () => {
    if (!fullName.trim() || !nik.trim()) {
      Alert.alert('Perhatian', 'Nama lengkap dan NIK wajib diisi.');
      return;
    }

    setLoading(true);
    const updated = {
      nik,
      fullName,
      birthDate: '1995-05-12',
      bloodType,
      allergies: allergiesText.split(',').map((s) => s.trim()).filter(Boolean),
      chronicDiseases: diseasesText.split(',').map((s) => s.trim()).filter(Boolean),
      currentMedications: [],
      emergencyNotes,
      updatedAt: Date.now(),
    };

    const success = await saveSecureMedicalProfile(updated);
    setLoading(false);

    if (success) {
      setMedicalProfile(updated);
      if (cloudUser) {
        const synced = await backupMedicalDataToSupabase(
          cloudUser.id,
          updated,
          emergencyContacts
        );
        if (synced.success) {
          setLastCloudBackupAt(Date.now());
        }
      }
      Alert.alert(
        'Tersimpan Aman',
        cloudUser
          ? 'Data rekam medis terenkripsi di perangkat & otomatis ter-backup ke Supabase Cloud.'
          : 'Data rekam medis berhasil dienkripsi ke Hardware-Backed Keystore.'
      );
    } else {
      Alert.alert('Gagal', 'Terjadi kesalahan saat mengenkripsi data rekam medis.');
    }
  };

  // Tambah kontak darurat offline
  const handleAddContact = async () => {
    if (!contactName.trim() || !contactPhone.trim()) {
      Alert.alert('Perhatian', 'Nama dan nomor telepon wajib diisi.');
      return;
    }

    const newContact: EmergencyContact = {
      id: `contact-${Date.now()}`,
      name: contactName,
      relation: contactRelation,
      phoneNumber: contactPhone,
      isPrimary: emergencyContacts.length === 0,
    };

    const updated = [newContact, ...emergencyContacts];
    addEmergencyContact(newContact);
    await saveSecureEmergencyContacts(updated);

    if (cloudUser) {
      const synced = await backupMedicalDataToSupabase(
        cloudUser.id,
        medicalProfile,
        updated
      );
      if (synced.success) setLastCloudBackupAt(Date.now());
    }

    setContactName('');
    setContactPhone('');
    Alert.alert('Berhasil', 'Kontak darurat offline tersimpan di perangkat.');
  };

  // Hapus kontak darurat
  const handleDeleteContact = async (id: string) => {
    removeEmergencyContact(id);
    const filtered = emergencyContacts.filter((c) => c.id !== id);
    await saveSecureEmergencyContacts(filtered);
    if (cloudUser) {
      await backupMedicalDataToSupabase(cloudUser.id, medicalProfile, filtered);
    }
  };

  // Handler Login / Daftar Akun Cloud Opsional (Supabase Auth)
  const handleCloudAuth = async () => {
    if (!authEmail.trim() || authPassword.length < 6) {
      Alert.alert('Validasi', 'Masukkan email valid dan kata sandi minimal 6 karakter.');
      return;
    }

    setLoading(true);
    if (authMode === 'register') {
      const res = await signUpWithSupabase(authEmail, authPassword);
      setLoading(false);
      if (res.error) {
        Alert.alert('Pendaftaran Gagal', res.error);
        return;
      }
      if (res.needsEmailConfirmation) {
        Alert.alert(
          'Cek Email Anda',
          'Tautan verifikasi telah dikirim ke email Anda. Klik tautan tersebut lalu masuk kembali.'
        );
        setAuthMode('login');
        return;
      }
      if (res.user) {
        setCloudUser(res.user);
        setAuthPassword('');
        Alert.alert('Berhasil', `Akun terdaftar & terhubung sebagai ${res.user.email}`);
      }
    } else {
      const res = await signInWithSupabase(authEmail, authPassword);
      setLoading(false);
      if (res.error || !res.user) {
        Alert.alert('Gagal Masuk', res.error || 'Email atau kata sandi salah.');
        return;
      }
      setCloudUser(res.user);
      setAuthPassword('');
      Alert.alert('Terhubung ke Cloud', `Berhasil masuk sebagai ${res.user.email}`);
    }
  };

  // Backup Manual ke Supabase
  const handleBackupToCloud = async () => {
    if (!cloudUser) return;
    setLoading(true);
    const currentProfile = medicalProfile ?? {
      nik,
      fullName,
      birthDate: '1995-05-12',
      bloodType,
      allergies: allergiesText.split(',').map((s) => s.trim()).filter(Boolean),
      chronicDiseases: diseasesText.split(',').map((s) => s.trim()).filter(Boolean),
      currentMedications: [],
      emergencyNotes,
      updatedAt: Date.now(),
    };

    const res = await backupMedicalDataToSupabase(
      cloudUser.id,
      currentProfile,
      emergencyContacts
    );
    setLoading(false);

    if (res.success) {
      setLastCloudBackupAt(Date.now());
      Alert.alert('☁️ Backup Berhasil', 'Rekam medis & kontak darurat berhasil diamankan ke Supabase (RLS aktif).');
    } else {
      Alert.alert('Gagal Backup', res.error || 'Periksa koneksi internet atau konfigurasi RLS Supabase.');
    }
  };

  // Restore Data dari Supabase ke Perangkat Lokal
  const handleRestoreFromCloud = async () => {
    if (!cloudUser) return;
    setLoading(true);
    const res = await restoreMedicalDataFromSupabase(cloudUser.id);
    setLoading(false);

    if (res.error) {
      Alert.alert('Gagal Restore', res.error);
      return;
    }

    if (res.profile) {
      setMedicalProfile(res.profile);
      await saveSecureMedicalProfile(res.profile);
      setNik(res.profile.nik);
      setFullName(res.profile.fullName);
      setBloodType(res.profile.bloodType);
      setAllergiesText(res.profile.allergies.join(', '));
      setDiseasesText(res.profile.chronicDiseases.join(', '));
      setEmergencyNotes(res.profile.emergencyNotes);
    }

    if (res.contacts.length > 0) {
      setEmergencyContacts(res.contacts);
      await saveSecureEmergencyContacts(res.contacts);
    }

    Alert.alert(
      '⬇️ Restore Selesai',
      res.profile || res.contacts.length > 0
        ? 'Data dari Supabase Cloud telah dipulihkan & dienkripsi ulang secara offline di perangkat.'
        : 'Belum ada data backup tersimpan untuk akun ini.'
    );
  };

  const handleCloudSignOut = async () => {
    await signOutFromSupabase();
    setCloudUser(null);
    Alert.alert('Keluar Akun', 'Sesi cloud ditutup. Data offline lokal Anda di HP tetap tersimpan aman.');
  };

  // Just-In-Time Permission & Unggah Dokumen Medis
  const handlePickDocument = async (useCamera: boolean) => {
    const permCat = useCamera ? 'camera' : 'mediaLibrary';
    const granted = await requestJustInTimePermission(permCat);

    if (!granted) {
      Alert.alert('Izin Ditolak', 'Aplikasi membutuhkan izin untuk mengambil foto dokumen medis Anda.');
      return;
    }

    try {
      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.85,
            allowsEditing: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
            allowsEditing: true,
          });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setLoading(true);
        const asset = result.assets[0];

        // Format nama berkas rapi & bermakna sesuai kategori
        const cat = selectedDocCategory;
        const now = new Date();
        const dateSuffix = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
        const ext = asset.fileName?.split('.').pop() || 'jpg';
        const cleanFileName = `${cat}_${dateSuffix}.${ext}`;

        const docNotes = customDocNotes.trim() || `Dokumen darurat: ${CATEGORY_MAP[cat]?.label || cat}`;

        const saved = await saveDocumentToVault(
          asset.uri,
          cleanFileName,
          cat,
          docNotes
        );

        setLoading(false);
        if (saved) {
          addMedicalDocument(saved);
          setCustomDocNotes('');
          Alert.alert('✅ Dokumen Tersimpan', `Berkas "${CATEGORY_MAP[cat]?.label || cat}" berhasil diamankan di Scoped Storage Sandbox.`);
        }
      }
    } catch (err) {
      setLoading(false);
      console.error('Error pick document:', err);
      Alert.alert('Gagal', 'Tidak dapat mengambil berkas.');
    }
  };

  const confirmDeleteDocument = (id: string, name: string) => {
    Alert.alert(
      'Hapus Dokumen?',
      `Apakah Anda yakin ingin menghapus berkas "${name}" dari brankas aman Scoped Storage?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: () => handleDeleteDocument(id),
        },
      ]
    );
  };

  const handleDeleteDocument = async (id: string) => {
    const success = await deleteDocumentFromVault(id);
    if (success) {
      removeMedicalDocument(id);
      Alert.alert('Terhapus', 'Dokumen telah dihapus dari sandbox aman.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.surface,
              height: modalMaxHeight,
              width: modalWidth,
              alignSelf: 'center',
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.title, { color: colors.textPrimary }]}>🔒 Medical Vault & Offline Hub</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Enkripsi Hardware-Backed (expo-secure-store)</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.inputBg }]}>
              <Text style={[styles.closeBtnText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Tab Selector */}
          <View style={[styles.tabContainer, { borderBottomColor: colors.border }]}>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: themeMode === 'dark' ? '#334155' : '#F0F2F5' },
                activeTab === 'profile' && { backgroundColor: colors.primary }
              ]}
              onPress={() => setActiveTab('profile')}
            >
              <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'profile' && styles.tabTextActive]}>
                🩸 Medis
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: themeMode === 'dark' ? '#334155' : '#F0F2F5' },
                activeTab === 'contacts' && { backgroundColor: colors.primary }
              ]}
              onPress={() => setActiveTab('contacts')}
            >
              <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'contacts' && styles.tabTextActive]}>
                📞 Kontak ({emergencyContacts.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: themeMode === 'dark' ? '#334155' : '#F0F2F5' },
                activeTab === 'documents' && { backgroundColor: colors.primary }
              ]}
              onPress={() => setActiveTab('documents')}
            >
              <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'documents' && styles.tabTextActive]}>
                📁 Brankas ({medicalDocuments.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: themeMode === 'dark' ? '#334155' : '#F0F2F5' },
                activeTab === 'cloud' && { backgroundColor: colors.secondary }
              ]}
              onPress={() => setActiveTab('cloud')}
            >
              <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'cloud' && styles.tabTextActive]}>
                {cloudUser ? '☁️ Aktif' : '☁️ Backup'}
              </Text>
            </TouchableOpacity>
          </View>

          {loading && (
            <View style={[styles.loadingBar, { backgroundColor: themeMode === 'dark' ? '#3F2212' : '#FFF3E0' }]}>
              <ActivityIndicator color={colors.primary} size="small" />
              <Text style={[styles.loadingText, { color: colors.accent }]}>Memproses enkripsi aman...</Text>
            </View>
          )}

          {/* Tab Content */}
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {loading && <MedicalVaultSkeleton />}

            {/* TAB 1: REKAM MEDIS */}
            {activeTab === 'profile' && (
              <View>
                <View style={[styles.badgeShield, { backgroundColor: themeMode === 'dark' ? '#143823' : '#E8F5E9', borderLeftColor: colors.success }]}>
                  <Text style={[styles.shieldText, { color: colors.success }]}>
                    🛡️ NIK & Data Darurat Terenkripsi Hardware (Android Keystore / iOS Keychain)
                  </Text>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Nomor Induk Kependudukan (NIK - Sensitif)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  value={nik}
                  onChangeText={setNik}
                  placeholder="16 digit NIK"
                  placeholderTextColor={colors.textDisabled}
                  keyboardType="numeric"
                  secureTextEntry={false}
                />

                <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Nama Lengkap Pemilik</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Nama Lengkap Pasien"
                  placeholderTextColor={colors.textDisabled}
                />

                <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Golongan Darah</Text>
                <View style={styles.bloodTypeRow}>
                  {(['A+', 'B+', 'AB+', 'O+', 'A-', 'B-', 'AB-', 'O-'] as BloodType[]).map((bt) => (
                    <TouchableOpacity
                      key={bt}
                      style={[
                        styles.bloodBadge,
                        { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                        bloodType === bt && { backgroundColor: colors.primary, borderColor: colors.primary }
                      ]}
                      onPress={() => setBloodType(bt)}
                    >
                      <Text
                        style={[
                          styles.bloodBadgeText,
                          { color: colors.textPrimary },
                          bloodType === bt && styles.bloodBadgeTextActive,
                        ]}
                      >
                        {bt}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Alergi Kritis (Obat / Makanan)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  value={allergiesText}
                  onChangeText={setAllergiesText}
                  placeholder="Contoh: Penisilin, Aspartam, Debu"
                  placeholderTextColor={colors.textDisabled}
                />

                <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Riwayat Penyakit Kronis</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  value={diseasesText}
                  onChangeText={setDiseasesText}
                  placeholder="Contoh: Asma, Hipertensi, Diabetes"
                  placeholderTextColor={colors.textDisabled}
                />

                <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Catatan Khusus Tindakan Pertama Darurat</Text>
                <TextInput
                  style={[styles.input, styles.textArea, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  value={emergencyNotes}
                  onChangeText={setEmergencyNotes}
                  multiline
                  numberOfLines={3}
                  placeholder="Instruksi khusus jika pasien pingsan..."
                  placeholderTextColor={colors.textDisabled}
                />

                <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSaveProfile}>
                  <Text style={styles.saveBtnText}>🔒 Simpan & Enkripsi Rekam Medis</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* TAB 2: KONTAK DARURAT OFFLINE */}
            {activeTab === 'contacts' && (
              <View>
                <View style={[styles.badgeShield, { backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD', borderLeftColor: colors.secondary }]}>
                  <Text style={[styles.shieldText, { color: colors.secondary }]}>
                    ⚡ Offline-First: Dapat diakses seketika tanpa koneksi internet saat darurat.
                  </Text>
                </View>

                {/* List Kontak */}
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Daftar Kontak Terdaftar</Text>
                {emergencyContacts.map((c) => (
                  <View key={c.id} style={[styles.contactCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
                    <View style={styles.contactInfo}>
                      <View style={styles.contactTitleRow}>
                        <Text style={[styles.contactName, { color: colors.textPrimary }]}>{c.name}</Text>
                        <Text style={[styles.contactRelation, { color: colors.secondary, backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD' }]}>{c.relation}</Text>
                      </View>
                      <Text style={[styles.contactPhone, { color: colors.textSecondary }]}>📞 {c.phoneNumber}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDeleteContact(c.id)}
                      style={styles.deleteContactBtn}
                    >
                      <Text style={[styles.deleteContactText, { color: colors.danger }]}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                ))}

                {/* Form Tambah Kontak */}
                <View style={[styles.addContactBox, { backgroundColor: colors.inputBg }]}>
                  <Text style={[styles.addContactTitle, { color: colors.textPrimary }]}>➕ Tambah Kontak Darurat Baru</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.textPrimary }]}
                    value={contactName}
                    onChangeText={setContactName}
                    placeholder="Nama Kontak (mis. dr. Danang / Ayah)"
                    placeholderTextColor={colors.textDisabled}
                  />
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.textPrimary }]}
                    value={contactRelation}
                    onChangeText={setContactRelation}
                    placeholder="Hubungan (mis. Pasangan / Dokter)"
                    placeholderTextColor={colors.textDisabled}
                  />
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceCard, borderColor: colors.border, color: colors.textPrimary }]}
                    value={contactPhone}
                    onChangeText={setContactPhone}
                    placeholder="Nomor Telepon / WhatsApp"
                    placeholderTextColor={colors.textDisabled}
                    keyboardType="phone-pad"
                  />
                  <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.secondary }]} onPress={handleAddContact}>
                    <Text style={styles.addBtnText}>Tambahkan Kontak</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* TAB 3: BRANKAS BERKAS SANDBOX */}
            {activeTab === 'documents' && (
              <View>
                <View style={[styles.badgeShield, { backgroundColor: themeMode === 'dark' ? '#3B1E22' : '#FFEBEE', borderLeftColor: colors.primary }]}>
                  <Text style={[styles.shieldText, { color: colors.primary }]}>
                    📂 Scoped Storage: Dokumen tersimpan aman di sandbox documentDirectory.
                  </Text>
                </View>

                {/* Section: Unggah Dokumen Baru */}
                <View style={[styles.uploadBox, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
                  <Text style={[styles.uploadBoxTitle, { color: colors.textPrimary }]}>
                    📤 Unggah Dokumen Medis Baru
                  </Text>
                  <Text style={[styles.uploadBoxSub, { color: colors.textSecondary }]}>
                    Pilih kategori dokumen untuk penamaan dan pengelompokan otomatis:
                  </Text>

                  {/* Category Chips Selector */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.catChipsScroll}
                    contentContainerStyle={styles.catChipsContent}
                  >
                    {(['BPJS', 'KTP', 'RESEP', 'HASIL_LAB', 'SURAT_RUJUKAN', 'LAINNYA'] as MedicalDocument['category'][]).map((cat) => {
                      const isSelected = selectedDocCategory === cat;
                      const info = CATEGORY_MAP[cat];
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[
                            styles.catChip,
                            { backgroundColor: themeMode === 'dark' ? '#1E293B' : '#F1F5F9', borderColor: colors.border },
                            isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }
                          ]}
                          onPress={() => setSelectedDocCategory(cat)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.catChipIcon}>{info.icon}</Text>
                          <Text
                            style={[
                              styles.catChipText,
                              { color: colors.textSecondary },
                              isSelected && { color: '#FFFFFF', fontWeight: '800' }
                            ]}
                          >
                            {info.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {/* Catatan Dokumen (Opsional) */}
                  <TextInput
                    style={[styles.input, styles.docNotesInput, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                    value={customDocNotes}
                    onChangeText={setCustomDocNotes}
                    placeholder="Catatan tambahan (mis. Kartu BPJS Kelas 1 / KTP Utama)..."
                    placeholderTextColor={colors.textDisabled}
                  />

                  {/* Tombol Ambil: Galeri atau Kamera */}
                  <View style={styles.docActions}>
                    <TouchableOpacity
                      style={[styles.docBtn, { backgroundColor: colors.secondary }]}
                      onPress={() => handlePickDocument(false)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.docBtnText}>🖼️ Dari Galeri</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.docBtn, { backgroundColor: colors.primary }]}
                      onPress={() => handlePickDocument(true)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.docBtnText}>📷 Foto Kamera</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Section List Dokumen */}
                <View style={styles.docListHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                    Dokumen Medis Tersimpan ({medicalDocuments.length})
                  </Text>
                </View>

                {medicalDocuments.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyIcon}>📄</Text>
                    <Text style={[styles.emptyText, { color: colors.textPrimary }]}>Belum ada dokumen medis diunggah.</Text>
                    <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                      Unggah foto KTP, kartu BPJS, atau resep obat untuk antisipasi saat darurat.
                    </Text>
                  </View>
                ) : (
                  medicalDocuments.map((doc) => {
                    const catInfo = CATEGORY_MAP[doc.category] || CATEGORY_MAP.LAINNYA;
                    return (
                      <View
                        key={doc.id}
                        style={[styles.docCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}
                      >
                        {/* Header: Category Badge + Truncated Filename & Secure Delete Button */}
                        <View style={styles.docHeader}>
                          <View style={styles.docTitleGroup}>
                            <View style={[styles.categoryBadge, { backgroundColor: themeMode === 'dark' ? '#0F172A' : catInfo.bgColor, borderColor: catInfo.color }]}>
                              <Text style={styles.categoryBadgeIcon}>{catInfo.icon}</Text>
                              <Text style={[styles.categoryBadgeText, { color: catInfo.color }]}>
                                {catInfo.label}
                              </Text>
                            </View>
                            <Text
                              style={[styles.docName, { color: colors.textPrimary }]}
                              numberOfLines={1}
                              ellipsizeMode="middle"
                            >
                              {doc.fileName}
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={[
                              styles.deleteDocBtn,
                              { backgroundColor: themeMode === 'dark' ? '#3F171A' : '#FEE2E2', borderColor: colors.danger }
                            ]}
                            onPress={() => confirmDeleteDocument(doc.id, doc.fileName)}
                            activeOpacity={0.7}
                            accessibilityLabel="Hapus dokumen"
                          >
                            <Text style={[styles.deleteDocBtnText, { color: colors.danger }]}>🗑️ Hapus</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Metadata Tag Row */}
                        <View style={styles.docMetaRow}>
                          <View style={[styles.docMetaBadge, { backgroundColor: themeMode === 'dark' ? '#1E293B' : '#F1F5F9' }]}>
                            <Text style={[styles.docMetaText, { color: colors.textSecondary }]}>
                              📅 {formatUploadedDate(doc.uploadedAt)}
                            </Text>
                          </View>
                          <View style={[styles.docMetaBadge, { backgroundColor: themeMode === 'dark' ? '#1E293B' : '#F1F5F9' }]}>
                            <Text style={[styles.docMetaText, { color: colors.textSecondary }]}>
                              📦 {(doc.fileSize / 1024).toFixed(1)} KB
                            </Text>
                          </View>
                          <View style={[styles.docMetaBadge, { backgroundColor: themeMode === 'dark' ? '#143823' : '#E8F5E9' }]}>
                            <Text style={[styles.docMetaText, { color: colors.success, fontWeight: '700' }]}>
                              🔒 Scoped Sandbox
                            </Text>
                          </View>
                        </View>

                        {/* Catatan Khusus */}
                        {doc.notes ? (
                          <View style={[styles.docNotesBox, { backgroundColor: colors.inputBg }]}>
                            <Text style={[styles.docNotesText, { color: colors.textPrimary }]}>
                              💬 {doc.notes}
                            </Text>
                          </View>
                        ) : null}

                        {/* Image Preview with Zoom Overlay */}
                        {doc.fileUri.startsWith('data:image') || doc.fileUri.startsWith('file:') ? (
                          <TouchableOpacity
                            style={[styles.docPreviewWrapper, { borderColor: colors.border }]}
                            onPress={() => setPreviewDoc(doc)}
                            activeOpacity={0.9}
                          >
                            <Image source={{ uri: doc.fileUri }} style={styles.docPreview} />
                            <View style={styles.docPreviewOverlay}>
                              <Text style={styles.docPreviewOverlayText}>🔍 Ketuk untuk Memperbesar Layar Penuh</Text>
                            </View>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* TAB 4: LOGIN OPSIONAL & BACKUP CLOUD SUPABASE */}
            {activeTab === 'cloud' && (
              <View>
                <View style={[styles.badgeShield, { backgroundColor: themeMode === 'dark' ? '#152E4D' : '#E3F2FD', borderLeftColor: colors.secondary }]}>
                  <Text style={[styles.shieldText, { color: colors.secondary }]}>
                    ☁️ Backup Cloud Opsional (Supabase Auth + RLS): Aplikasi darurat tetap bisa dipakai tanpa login. Login hanya jika ingin mem-backup data medis saat ganti HP.
                  </Text>
                </View>

                {cloudUser ? (
                  <View style={[styles.cloudBox, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
                    <Text style={[styles.cloudStatusTitle, { color: colors.success }]}>
                      🟢 Akun Cloud Terhubung
                    </Text>
                    <Text style={[styles.cloudEmailText, { color: colors.textPrimary }]}>
                      Email: {cloudUser.email}
                    </Text>
                    <Text style={[styles.cloudMetaText, { color: colors.textSecondary }]}>
                      Backup terakhir:{' '}
                      {lastCloudBackupAt
                        ? formatUploadedDate(lastCloudBackupAt)
                        : 'Belum dilakukan di sesi ini'}
                    </Text>

                    <TouchableOpacity
                      style={[styles.saveBtn, { backgroundColor: colors.secondary, marginTop: 14 }]}
                      onPress={handleBackupToCloud}
                    >
                      <Text style={styles.saveBtnText}>⬆️ Backup Data ke Cloud Sekarang</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.saveBtn, { backgroundColor: colors.success, marginTop: 10 }]}
                      onPress={handleRestoreFromCloud}
                    >
                      <Text style={styles.saveBtnText}>⬇️ Pulihkan (Restore) dari Cloud</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.logoutBtn, { borderColor: colors.danger }]}
                      onPress={handleCloudSignOut}
                    >
                      <Text style={[styles.logoutBtnText, { color: colors.danger }]}>
                        🚪 Keluar Akun Cloud
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={[styles.cloudBox, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
                    <View style={styles.authModeRow}>
                      <TouchableOpacity
                        style={[
                          styles.authModeBtn,
                          { backgroundColor: colors.inputBg },
                          authMode === 'login' && { backgroundColor: colors.secondary },
                        ]}
                        onPress={() => setAuthMode('login')}
                      >
                        <Text
                          style={[
                            styles.authModeText,
                            { color: authMode === 'login' ? '#FFFFFF' : colors.textSecondary },
                          ]}
                        >
                          Masuk Akun
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.authModeBtn,
                          { backgroundColor: colors.inputBg },
                          authMode === 'register' && { backgroundColor: colors.secondary },
                        ]}
                        onPress={() => setAuthMode('register')}
                      >
                        <Text
                          style={[
                            styles.authModeText,
                            { color: authMode === 'register' ? '#FFFFFF' : colors.textSecondary },
                          ]}
                        >
                          Daftar Baru
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Email Pengguna</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                      value={authEmail}
                      onChangeText={setAuthEmail}
                      placeholder="contoh@email.com"
                      placeholderTextColor={colors.textDisabled}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />

                    <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Kata Sandi (min. 6 karakter)</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                      value={authPassword}
                      onChangeText={setAuthPassword}
                      placeholder="••••••"
                      placeholderTextColor={colors.textDisabled}
                      secureTextEntry
                    />

                    <TouchableOpacity
                      style={[styles.saveBtn, { backgroundColor: colors.secondary, marginTop: 16 }]}
                      onPress={handleCloudAuth}
                    >
                      <Text style={styles.saveBtnText}>
                        {authMode === 'login' ? '☁️ Masuk & Aktifkan Backup' : '✨ Daftar Akun Cloud'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {/* ── FULLSCREEN DOCUMENT IMAGE VIEWER MODAL ── */}
      <Modal visible={previewDoc !== null} transparent animationType="fade">
        <View style={styles.fullPreviewOverlay}>
          <SafeAreaView style={styles.fullPreviewSafeArea}>
            <View style={styles.fullPreviewHeader}>
              <View style={styles.fullPreviewTitleCol}>
                <Text style={styles.fullPreviewTitle} numberOfLines={1}>
                  {previewDoc?.fileName}
                </Text>
                <Text style={styles.fullPreviewSubtitle}>
                  {previewDoc ? (CATEGORY_MAP[previewDoc.category]?.label || previewDoc.category) : ''} • Scoped Storage
                </Text>
              </View>
              <TouchableOpacity
                style={styles.fullPreviewCloseBtn}
                onPress={() => setPreviewDoc(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.fullPreviewCloseText}>✕ Tutup</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.fullPreviewImageContainer}>
              {previewDoc && (
                <Image
                  source={{ uri: previewDoc.fileUri }}
                  style={styles.fullPreviewImage}
                  resizeMode="contain"
                />
              )}
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '88%',
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: '#F5F5F5',
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#F0F2F5',
  },
  tabActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.surface,
  },
  loadingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
    backgroundColor: '#FFF3E0',
  },
  loadingText: {
    fontSize: 12,
    color: COLORS.accent,
    fontWeight: '600',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 20,
    paddingBottom: 60,
  },
  badgeShield: {
    backgroundColor: '#E8F5E9',
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  shieldText: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  bloodTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bloodBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFF',
  },
  bloodBadgeActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  bloodBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  bloodBadgeTextActive: {
    color: COLORS.surface,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  saveBtnText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  contactCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  contactInfo: {
    flex: 1,
  },
  contactTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contactName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  contactRelation: {
    fontSize: 11,
    color: COLORS.secondary,
    fontWeight: '600',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  contactPhone: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  deleteContactBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  deleteContactText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  addContactBox: {
    marginTop: 16,
    backgroundColor: '#F8F9FA',
    padding: 14,
    borderRadius: 10,
    gap: 8,
  },
  addContactTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addBtn: {
    backgroundColor: COLORS.secondary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  addBtnText: {
    color: COLORS.surface,
    fontWeight: '700',
    fontSize: 13,
  },
  // Upload Box
  uploadBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  uploadBoxTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  uploadBoxSub: {
    fontSize: 12,
    marginBottom: 10,
  },
  catChipsScroll: {
    marginBottom: 10,
  },
  catChipsContent: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  catChipIcon: {
    fontSize: 13,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  docNotesInput: {
    marginBottom: 12,
    fontSize: 12,
    paddingVertical: 8,
  },
  docActions: {
    flexDirection: 'row',
    gap: 10,
  },
  docBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  docBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  docListHeader: {
    marginBottom: 8,
  },
  docCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  docHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  docTitleGroup: {
    flex: 1,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    gap: 4,
    marginBottom: 6,
  },
  categoryBadgeIcon: {
    fontSize: 12,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  docName: {
    fontSize: 14,
    fontWeight: '700',
  },
  deleteDocBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  deleteDocBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  docMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  docMetaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  docMetaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  docNotesBox: {
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  docNotesText: {
    fontSize: 12,
    lineHeight: 16,
  },
  docPreviewWrapper: {
    marginTop: 10,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
    backgroundColor: '#000000',
  },
  docPreview: {
    width: '100%',
    height: 180,
    resizeMode: 'contain',
  },
  docPreviewOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  docPreviewOverlayText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  fullPreviewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
  },
  fullPreviewSafeArea: {
    flex: 1,
  },
  fullPreviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  fullPreviewTitleCol: {
    flex: 1,
    marginRight: 12,
  },
  fullPreviewTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  fullPreviewSubtitle: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  fullPreviewCloseBtn: {
    backgroundColor: '#E53935',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  fullPreviewCloseText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  fullPreviewImageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  fullPreviewImage: {
    width: '100%',
    height: '100%',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  cloudBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  cloudStatusTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  cloudEmailText: {
    fontSize: 13,
    fontWeight: '700',
  },
  cloudMetaText: {
    fontSize: 11,
    marginTop: 4,
  },
  authModeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  authModeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  authModeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  logoutBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
