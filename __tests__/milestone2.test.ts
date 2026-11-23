// ============================================================
// __tests__/milestone2.test.ts
// Unit Tests — Milestone 2: Offline-First & Secure Storage Integration
// Deliverables:
// 1. expo-secure-store (Hardware-backed encrypted sensitive data)
// 2. expo-file-system (Scoped storage document vault sandbox)
// 3. Just-In-Time Permissions (Location/Camera/Storage flow)
// ============================================================

import { useAppStore } from '../src/store/locationStore';
import {
  saveSecureMedicalProfile,
  loadSecureMedicalProfile,
  saveSecureEmergencyContacts,
  loadSecureEmergencyContacts,
  verifySecurityPin,
  setSecurityPin,
} from '../src/services/secureStorage';
import {
  saveDocumentToVault,
  loadDocumentsFromVault,
  deleteDocumentFromVault,
  getVaultDirectoryPath,
} from '../src/services/fileVault';
import { checkPermissionStatus } from '../src/services/permissionManager';
import { MedicalProfile, EmergencyContact } from '../src/types';

describe('Milestone 2: Secure Storage & Offline-First Architecture', () => {
  beforeEach(() => {
    // Reset store state
    useAppStore.setState({
      medicalProfile: null,
      emergencyContacts: [],
      medicalDocuments: [],
      isSecurityUnlocked: true,
      isStorageLoading: false,
    });
  });

  // ── 1. Secure Storage Enkripsi NIK & Rekam Medis Singkat ────
  describe('Deliverable 1: Hardware-Backed Secure Storage', () => {
    const mockProfile: MedicalProfile = {
      nik: '3171012345670001',
      fullName: 'Ahmad Dahlan',
      birthDate: '1990-08-01',
      bloodType: 'AB+',
      allergies: ['Penisilin'],
      chronicDiseases: ['Hipertensi'],
      currentMedications: ['Amlodipine 5mg'],
      emergencyNotes: 'Bila tidak sadar, hubungi ambulans dan dokter spesialis.',
      updatedAt: Date.now(),
    };

    it('berhasil menyimpan dan membaca rekam medis terenkripsi', async () => {
      const saved = await saveSecureMedicalProfile(mockProfile);
      expect(saved).toBe(true);

      const loaded = await loadSecureMedicalProfile();
      expect(loaded).not.toBeNull();
      expect(loaded?.nik).toBe(mockProfile.nik);
      expect(loaded?.bloodType).toBe('AB+');
      expect(loaded?.allergies).toContain('Penisilin');
    });

    it('berhasil menyimpan dan membaca kontak darurat offline-first', async () => {
      const contacts: EmergencyContact[] = [
        {
          id: 'c-1',
          name: 'dr. Sarah',
          relation: 'Dokter Spesialis',
          phoneNumber: '081299998888',
          isPrimary: true,
        },
      ];

      const saved = await saveSecureEmergencyContacts(contacts);
      expect(saved).toBe(true);

      const loaded = await loadSecureEmergencyContacts();
      expect(loaded).toHaveLength(1);
      expect(loaded[0].name).toBe('dr. Sarah');
    });

    it('mengelola PIN keamanan akses rekam medis', async () => {
      await setSecurityPin('1234');
      const isValid = await verifySecurityPin('1234');
      expect(isValid).toBe(true);

      const isInvalid = await verifySecurityPin('9999');
      expect(isInvalid).toBe(false);
    });
  });

  // ── 2. Scoped Storage Document Vault (expo-file-system) ─────
  describe('Deliverable 2: Scoped Storage Sandbox (documentDirectory)', () => {
    it('memvalidasi path direktori sandbox vault', () => {
      const path = getVaultDirectoryPath();
      expect(typeof path).toBe('string');
      expect(path.length).toBeGreaterThan(0);
    });

    it('dapat menyimpan metadata berkas medis ke vault index', async () => {
      const newDoc = await saveDocumentToVault(
        'mock://file/path/ktp.jpg',
        'kartu_identitas.jpg',
        'KTP',
        'Scan KTP darurat'
      );

      expect(newDoc).not.toBeNull();
      expect(newDoc?.category).toBe('KTP');
      expect(newDoc?.fileName).toBe('kartu_identitas.jpg');

      const allDocs = await loadDocumentsFromVault();
      expect(allDocs.some((d) => d.id === newDoc?.id)).toBe(true);

      // Hapus dokumen
      if (newDoc) {
        const deleted = await deleteDocumentFromVault(newDoc.id);
        expect(deleted).toBe(true);
        const docsAfterDelete = await loadDocumentsFromVault();
        expect(docsAfterDelete.some((d) => d.id === newDoc.id)).toBe(false);
      }
    });
  });

  // ── 3. Just-In-Time Permissions ────────────────────────────
  describe('Deliverable 3: Just-In-Time Runtime Permissions Flow', () => {
    it('memeriksa status permission tanpa crash', async () => {
      const locStatus = await checkPermissionStatus('location');
      expect(locStatus).toHaveProperty('granted');
      expect(locStatus).toHaveProperty('status');

      const camStatus = await checkPermissionStatus('camera');
      expect(camStatus).toHaveProperty('granted');

      const mediaStatus = await checkPermissionStatus('mediaLibrary');
      expect(mediaStatus).toHaveProperty('granted');
    });
  });

  // ── 4. Zustand Store M2 Actions ───────────────────────────
  describe('Zustand Store Integration for Milestone 2', () => {
    it('dapat mengupdate emergencyContacts secara immutatif', () => {
      const contact: EmergencyContact = {
        id: 'c-test',
        name: 'Budi Test',
        relation: 'Keluarga',
        phoneNumber: '0812345678',
        isPrimary: false,
      };

      useAppStore.getState().addEmergencyContact(contact);
      expect(useAppStore.getState().emergencyContacts).toHaveLength(1);

      useAppStore.getState().removeEmergencyContact('c-test');
      expect(useAppStore.getState().emergencyContacts).toHaveLength(0);
    });
  });
});
