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

export function useResponsiveLayout(): ResponsiveLayoutMetrics {
  const { width, height } = useWindowDimensions();

  return useMemo(
    () => computeResponsiveMetrics(width, height),
    [width, height]
  );
}

export default useResponsiveLayout;
