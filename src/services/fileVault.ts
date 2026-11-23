// ============================================================
// src/services/fileVault.ts
// Modul Scoped Storage Document Vault (expo-file-system)
// Milestone 2: Deliverable #2 (documentDirectory Sandbox)
//
// Menangani penyimpanan dokumen & foto rekam medis (KTP, BPJS, Resep)
// di sandbox aman documentDirectory aplikasi agar terisolasi dari aplikasi lain.
// ============================================================

import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { MedicalDocument } from '../types';

const VAULT_SUBDIR = 'medical_vault';
const VAULT_INDEX_FILE = 'vault_metadata.json';

/**
 * Mendapatkan path absolut direktori berkas aman documentDirectory
 */
export function getVaultDirectoryPath(): string {
  if (Platform.OS === 'web') {
    return 'indexeddb://smarthealth_vault';
  }
  return `${FileSystem.documentDirectory}${VAULT_SUBDIR}/`;
}

/**
 * Inisialisasi direktori sandbox berkas jika belum ada
 */
export async function initializeVaultDirectory(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') return true;

    const dirPath = getVaultDirectoryPath();
    const dirInfo = await FileSystem.getInfoAsync(dirPath);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(dirPath, { intermediates: true });
    }
    return true;
  } catch (error) {
    console.error('[FileVault] Gagal inisialisasi vault directory:', error);
    return false;
  }
}

/**
 * Menyimpan berkas dari URI eksternal (misal hasil picker/kamera) ke dalam documentDirectory sandbox
 */
export async function saveDocumentToVault(
  sourceUri: string,
  fileName: string,
  category: MedicalDocument['category'],
  notes?: string
): Promise<MedicalDocument | null> {
  try {
    await initializeVaultDirectory();

    const timestamp = Date.now();
    const safeName = `${timestamp}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const destinationUri = Platform.OS === 'web' 
      ? sourceUri // Pada web, simpan referensi blob/data URL
      : `${getVaultDirectoryPath()}${safeName}`;

    let fileSize = 0;

    if (Platform.OS !== 'web') {
      // Salin berkas ke Scoped Storage Sandbox
      await FileSystem.copyAsync({
        from: sourceUri,
        to: destinationUri,
      });

      const fileInfo = await FileSystem.getInfoAsync(destinationUri);
      if (fileInfo.exists && typeof fileInfo.size === 'number') {
        fileSize = fileInfo.size;
      }
    } else {
      fileSize = 1024 * 50; // Estimasi 50KB untuk web demo
    }

    const doc: MedicalDocument = {
      id: `DOC-${timestamp}-${Math.floor(Math.random() * 1000)}`,
      fileName,
      fileUri: destinationUri,
      fileSize,
      mimeType: fileName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
      category,
      uploadedAt: timestamp,
      notes,
    };

    // Update indeks metadata berkas
    await appendToVaultIndex(doc);

    return doc;
  } catch (error) {
    console.error('[FileVault] Gagal menyimpan dokumen:', error);
    return null;
  }
}

/**
 * Membaca seluruh daftar dokumen dari indeks metadata
 */
export async function loadDocumentsFromVault(): Promise<MedicalDocument[]> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(VAULT_INDEX_FILE);
        return raw ? JSON.parse(raw) : [];
      }
      return [];
    }

    await initializeVaultDirectory();
    const indexPath = `${getVaultDirectoryPath()}${VAULT_INDEX_FILE}`;
    const fileInfo = await FileSystem.getInfoAsync(indexPath);
    if (!fileInfo.exists) return [];

    const raw = await FileSystem.readAsStringAsync(indexPath);
    return JSON.parse(raw) as MedicalDocument[];
  } catch (error) {
    console.error('[FileVault] Gagal membaca indeks dokumen:', error);
    return [];
  }
}

/**
 * Menghapus dokumen dari documentDirectory sandbox dan indeksnya
 */
export async function deleteDocumentFromVault(id: string): Promise<boolean> {
  try {
    const docs = await loadDocumentsFromVault();
    const target = docs.find((d) => d.id === id);

    if (target && Platform.OS !== 'web') {
      const fileInfo = await FileSystem.getInfoAsync(target.fileUri);
      if (fileInfo.exists) {
        await FileSystem.deleteAsync(target.fileUri, { idempotent: true });
      }
    }

    const updated = docs.filter((d) => d.id !== id);

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(VAULT_INDEX_FILE, JSON.stringify(updated));
      }
      return true;
    }

    const indexPath = `${getVaultDirectoryPath()}${VAULT_INDEX_FILE}`;
    await FileSystem.writeAsStringAsync(indexPath, JSON.stringify(updated));
    return true;
  } catch (error) {
    console.error(`[FileVault] Gagal menghapus dokumen ${id}:`, error);
    return false;
  }
}

/**
 * Helper internal untuk menyimpan perubahan ke file metadata
 */
async function appendToVaultIndex(newDoc: MedicalDocument): Promise<void> {
  const current = await loadDocumentsFromVault();
  const updated = [newDoc, ...current];

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(VAULT_INDEX_FILE, JSON.stringify(updated));
    }
    return;
  }

  const indexPath = `${getVaultDirectoryPath()}${VAULT_INDEX_FILE}`;
  await FileSystem.writeAsStringAsync(indexPath, JSON.stringify(updated));
}
