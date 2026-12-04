// ============================================================
// src/hooks/useResponsiveLayout.ts
// Custom Hook — Responsive Flexbox & Orientation Engine (useWindowDimensions)
// Milestone 4: Deliverable #1
//
// Menghitung metrik tata letak secara dinamis saat ukuran layar
// berubah atau perangkat diputar antara Portrait dan Landscape.
// ============================================================

import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export interface ResponsiveLayoutMetrics {
  width: number;
  height: number;
  isLandscape: boolean;
  isTablet: boolean;
  isCompact: boolean;
  gridColumns: 2 | 4;
  menuCardWidth: '48%' | '23.5%';
  horizontalPadding: number;
  modalMaxHeight: '88%' | '94%';
  modalWidth: number | '100%';
  panicButtonSize: number;
}

/**
 * Fungsi murni untuk menghitung metrik layout responsif berdasarkan dimensi layar.
 * Dipisahkan agar mudah diuji pada unit test maupun digunakan di UI.
 */
export function computeResponsiveMetrics(
  width: number,
  height: number
): ResponsiveLayoutMetrics {
  const isLandscape = width > height;
  const isTablet = Math.min(width, height) >= 600 || width >= 768;
  const isCompact = width < 360;
  const useFourColumns = isLandscape || isTablet;

  return {
    width,
    height,
    isLandscape,
    isTablet,
    isCompact,
    gridColumns: useFourColumns ? 4 : 2,
    menuCardWidth: useFourColumns ? '23.5%' : '48%',
    horizontalPadding: isTablet ? 24 : isLandscape ? 20 : 16,
    modalMaxHeight: isLandscape ? '94%' : '88%',
    modalWidth: isTablet || isLandscape ? Math.min(width - 32, 720) : '100%',
    panicButtonSize: isLandscape ? 104 : isCompact ? 114 : 130,
  };
}

/**
 * useResponsiveLayout
 *
 * Hook responsif berbasis `useWindowDimensions()` untuk beradaptasi
 * secara real-time saat rotasi layar (portrait <-> landscape) atau resize web.
 */
export function useResponsiveLayout(): ResponsiveLayoutMetrics {
  const { width, height } = useWindowDimensions();

  return useMemo(
    () => computeResponsiveMetrics(width, height),
    [width, height]
  );
}

export default useResponsiveLayout;
