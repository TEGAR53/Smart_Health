// ============================================================
// metro.config.js
// Metro Bundler Configuration — Smart Health
// Mengarahkan react-native-maps ke shim khusus Web saat di browser
// ============================================================

const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Intersep resolveRequest agar pada platform web, react-native-maps
// dialihkan ke shim web buatan kita
const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'react-native-maps') {
    return {
      filePath: path.resolve(__dirname, 'src/components/map/react-native-maps.web.tsx'),
      type: 'sourceFile',
    };
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;

