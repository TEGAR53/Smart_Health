// ============================================================
// src/components/map/react-native-maps.web.tsx
// Web Shim untuk react-native-maps
// Memungkinkan aplikasi berjalan di browser tanpa native crash
// ============================================================

import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';

export const PROVIDER_GOOGLE = 'google';
export const PROVIDER_DEFAULT = 'default';

export interface Region {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface MapViewProps extends ViewProps {
  provider?: string;
  initialRegion?: Region;
  region?: Region;
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  showsCompass?: boolean;
  showsScale?: boolean;
  mapType?: string;
  userInterfaceStyle?: 'light' | 'dark';
  customMapStyle?: Record<string, unknown>[];
  toolbarEnabled?: boolean;
  children?: React.ReactNode;
}

export class MapView extends React.Component<MapViewProps> {
  animateToRegion(_region: Region, _duration?: number) {
    // No-op di web browser
  }

  fitToCoordinates(_coords: Array<{ latitude: number; longitude: number }>, _options?: unknown) {
    // No-op di web browser
  }

  render() {
    const { style, children, ...rest } = this.props;
    return (
      <View style={[styles.container, style]} {...rest}>
        {children}
      </View>
    );
  }
}

export const Marker: React.FC<any> = ({ children, style, ...rest }) => (
  <View style={style} {...rest}>
    {children}
  </View>
);

export const Callout: React.FC<any> = ({ children, style, ...rest }) => (
  <View style={style} {...rest}>
    {children}
  </View>
);

export const Circle: React.FC<any> = () => null;
export const Polygon: React.FC<any> = () => null;
export const Polyline: React.FC<any> = () => null;

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});

export default MapView;

