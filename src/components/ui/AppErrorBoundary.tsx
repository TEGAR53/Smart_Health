// ============================================================
// src/components/ui/AppErrorBoundary.tsx
// Global React Error Boundary — Smart Health Emergency Response
// Milestone 5: Architect's Audit Protocol — Check 1 & Check 2
//
// Menjaga agar aplikasi tidak berhenti total (white-screen) bila terjadi
// error render tak terduga, dengan menyediakan tombol Pulihkan & Panggil 119.
// ============================================================

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { EMERGENCY_NUMBERS } from '../../constants';
import { safeOpenEmergencyDialer } from '../../utils/errorHandler';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorTitle: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = {
    hasError: false,
    errorTitle: '',
  };

  public static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorTitle: error?.message ? error.message.slice(0, 120) : 'Gangguan antarmuka',
    };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Menangkap error render:', error, errorInfo.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorTitle: '' });
  };

  private handleEmergencyCall = (): void => {
    void safeOpenEmergencyDialer(EMERGENCY_NUMBERS.AMBULANCE, 'Ambulans Nasional 119');
  };

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.icon}>🛡️</Text>
          <Text style={styles.title}>Pemulihan Antarmuka Darurat</Text>
          <Text style={styles.desc}>
            Terjadi gangguan tampilan sementara. Data medis lokal Anda tetap aman dan Anda tetap bisa menghubungi 119 secara langsung.
          </Text>

          <TouchableOpacity
            style={styles.emergencyBtn}
            onPress={this.handleEmergencyCall}
            activeOpacity={0.85}
          >
            <Text style={styles.emergencyBtnText}>📞 Hubungi Ambulans 119</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.retryBtn}
            onPress={this.handleReset}
            activeOpacity={0.85}
          >
            <Text style={styles.retryBtnText}>🔄 Muat Ulang Tampilan</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  icon: {
    fontSize: 48,
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#F8FAFC',
    textAlign: 'center',
    marginBottom: 8,
  },
  desc: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    maxWidth: 340,
  },
  emergencyBtn: {
    backgroundColor: '#E53935',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
    marginBottom: 12,
  },
  emergencyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  retryBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
  },
  retryBtnText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default AppErrorBoundary;
