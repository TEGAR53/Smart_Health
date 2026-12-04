// ============================================================
// src/utils/errorHandler.ts
// Explicit Error Taxonomy & Safe Actionable Error Helpers
// Milestone 5: Architect's Audit Protocol — Check 1 (Explicit Error Handling)
// ============================================================

import { Alert, Linking } from 'react-native';

export type AppErrorCategory =
  | 'NETWORK'
  | 'TIMEOUT'
  | 'PERMISSION'
  | 'VALIDATION'
  | 'STORAGE'
  | 'AUTH'
  | 'UNKNOWN';

export interface StructuredAppError {
  category: AppErrorCategory;
  userMessage: string;
  actionHint: string;
}

/**
 * Mengklasifikasikan error mentah menjadi kategori terstruktur agar pesan ke pengguna
 * aman, jelas, dan tidak membocorkan detail internal/stack trace backend.
 */
export function classifyAppError(error: unknown): StructuredAppError {
  const raw =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error ?? '').toLowerCase();

  if (raw.includes('abort') || raw.includes('timeout') || raw.includes('timed out')) {
    return {
      category: 'TIMEOUT',
      userMessage: 'Koneksi ke server memakan waktu terlalu lama.',
      actionHint: 'Periksa kestabilan internet Anda atau gunakan mode cache offline.',
    };
  }

  if (
    raw.includes('network') ||
    raw.includes('fetch') ||
    raw.includes('offline') ||
    raw.includes('failed to connect')
  ) {
    return {
      category: 'NETWORK',
      userMessage: 'Tidak dapat terhubung ke jaringan server.',
      actionHint: 'Aplikasi dialihkan ke data lokal tersimpan (Offline Fallback).',
    };
  }

  if (raw.includes('permission') || raw.includes('denied') || raw.includes('izin')) {
    return {
      category: 'PERMISSION',
      userMessage: 'Izin perangkat belum diaktifkan.',
      actionHint: 'Buka Pengaturan HP untuk mengaktifkan akses Lokasi, Kamera, atau Galeri.',
    };
  }

  if (
    raw.includes('invalid login') ||
    raw.includes('jwt') ||
    raw.includes('session') ||
    raw.includes('auth') ||
    raw.includes('password')
  ) {
    return {
      category: 'AUTH',
      userMessage: 'Autentikasi akun gagal atau sesi telah berakhir.',
      actionHint: 'Periksa kembali email/kata sandi Anda dan coba masuk ulang.',
    };
  }

  if (raw.includes('storage') || raw.includes('keystore') || raw.includes('file')) {
    return {
      category: 'STORAGE',
      userMessage: 'Gagal membaca atau menyimpan data ke penyimpanan aman perangkat.',
      actionHint: 'Pastikan ruang penyimpanan perangkat mencukupi lalu coba lagi.',
    };
  }

  if (raw.includes('wajib') || raw.includes('valid') || raw.includes('format')) {
    return {
      category: 'VALIDATION',
      userMessage: 'Input data belum lengkap atau format belum sesuai.',
      actionHint: 'Lengkapi seluruh kolom yang bertanda wajib sebelum menyimpan.',
    };
  }

  return {
    category: 'UNKNOWN',
    userMessage: 'Terjadi gangguan tak terduga saat memproses permintaan.',
    actionHint: 'Silakan coba ulangi beberapa saat lagi.',
  };
}

/**
 * Menghasilkan pesan error yang aman dan informatif untuk ditampilkan ke pengguna
 */
export function formatSafeErrorMessage(error: unknown, featureName: string): string {
  const classified = classifyAppError(error);
  return `${featureName}: ${classified.userMessage} ${classified.actionHint}`;
}

/**
 * Membuka dialer telepon secara aman dengan explicit error fallback (tanpa silent catch).
 */
export async function safeOpenEmergencyDialer(
  phoneNumber: string,
  label: string = 'Layanan Darurat'
): Promise<boolean> {
  const sanitized = phoneNumber.replace(/[^0-9+*#]/g, '');
  if (!sanitized) {
    Alert.alert('Nomor Tidak Valid', `Nomor ${label} belum tersedia.`);
    return false;
  }

  try {
    const url = `tel:${sanitized}`;
    await Linking.openURL(url);
    return true;
  } catch (err) {
    const classified = classifyAppError(err);
    Alert.alert(
      `Dialer Tidak Tersedia (${label})`,
      `Perangkat tidak mendukung panggilan langsung (${classified.category}).\n\nSilakan hubungi manual nomor: ${phoneNumber}`
    );
    return false;
  }
}
