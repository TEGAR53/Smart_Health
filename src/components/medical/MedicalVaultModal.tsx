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
import { LIGHT_THEME, DARK_THEME, COLORS } from '../../constants';
import { BloodType, EmergencyContact, MedicalDocument } from '../../types';

interface MedicalVaultModalProps {
  visible: boolean;
  onClose: () => void;
}

export const MedicalVaultModal: React.FC<MedicalVaultModalProps> = ({ visible, onClose }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'contacts' | 'documents'>('profile');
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
  const themeMode = useAppStore((s) => s.themeMode);
  const colors = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;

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
      Alert.alert('Tersimpan Aman', 'Data rekam medis berhasil dienkripsi ke Hardware-Backed Keystore.');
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

    setContactName('');
    setContactPhone('');
    Alert.alert('Berhasil', 'Kontak darurat offline tersimpan di perangkat.');
  };

  // Hapus kontak darurat
  const handleDeleteContact = async (id: string) => {
    removeEmergencyContact(id);
    const filtered = emergencyContacts.filter((c) => c.id !== id);
    await saveSecureEmergencyContacts(filtered);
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
            quality: 0.8,
            allowsEditing: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            allowsEditing: true,
          });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setLoading(true);
        const asset = result.assets[0];
        const fileName = asset.fileName || `kartu_medis_${Date.now()}.jpg`;

        const saved = await saveDocumentToVault(
          asset.uri,
          fileName,
          'BPJS',
          'Dokumen identitas medis darurat'
        );

        setLoading(false);
        if (saved) {
          addMedicalDocument(saved);
          Alert.alert('Berhasil', 'Dokumen medis berhasil disimpan ke Scoped Storage Sandbox.');
        }
      }
    } catch (err) {
      setLoading(false);
      console.error('Error pick document:', err);
      Alert.alert('Gagal', 'Tidak dapat mengambil berkas.');
    }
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
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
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
                🩸 Rekam Medis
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
          </View>

          {loading && (
            <View style={[styles.loadingBar, { backgroundColor: themeMode === 'dark' ? '#3F2212' : '#FFF3E0' }]}>
              <ActivityIndicator color={colors.primary} size="small" />
              <Text style={[styles.loadingText, { color: colors.accent }]}>Memproses enkripsi aman...</Text>
            </View>
          )}

          {/* Tab Content */}
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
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

                {/* Action Buttons */}
                <View style={styles.docActions}>
                  <TouchableOpacity
                    style={[styles.docBtn, { backgroundColor: colors.secondary }]}
                    onPress={() => handlePickDocument(false)}
                  >
                    <Text style={styles.docBtnText}>🖼️ Dari Galeri</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.docBtn, { backgroundColor: colors.primary }]}
                    onPress={() => handlePickDocument(true)}
                  >
                    <Text style={styles.docBtnText}>📷 Foto Kamera</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Dokumen Medis Tersimpan ({medicalDocuments.length})</Text>

                {medicalDocuments.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyIcon}>📄</Text>
                    <Text style={[styles.emptyText, { color: colors.textPrimary }]}>Belum ada dokumen medis diunggah.</Text>
                    <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                      Unggah foto KTP, kartu BPJS, atau resep obat untuk antisipasi saat darurat.
                    </Text>
                  </View>
                ) : (
                  medicalDocuments.map((doc) => (
                    <View key={doc.id} style={[styles.docCard, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
                      <View style={styles.docHeader}>
                        <Text style={[styles.docName, { color: colors.textPrimary }]}>📄 {doc.fileName}</Text>
                        <TouchableOpacity onPress={() => handleDeleteDocument(doc.id)}>
                          <Text style={[styles.deleteContactText, { color: colors.danger }]}>Hapus</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.docMeta, { color: colors.textSecondary }]}>
                        Kategori: {doc.category} • Ukuran: {(doc.fileSize / 1024).toFixed(1)} KB
                      </Text>
                      {doc.notes && <Text style={[styles.docNotes, { color: colors.textPrimary }]}>Catatan: {doc.notes}</Text>}
                      {doc.fileUri.startsWith('data:image') || doc.fileUri.startsWith('file:') ? (
                        <Image source={{ uri: doc.fileUri }} style={styles.docPreview} />
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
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
  docActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  docBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  docBtnText: {
    color: COLORS.surface,
    fontWeight: '700',
    fontSize: 13,
  },
  docCard: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  docHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  docName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  docNotes: {
    fontSize: 12,
    color: COLORS.textPrimary,
    marginTop: 4,
    fontStyle: 'italic',
  },
  docPreview: {
    width: '100%',
    height: 140,
    borderRadius: 8,
    marginTop: 8,
    resizeMode: 'cover',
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
});
