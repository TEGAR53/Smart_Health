// Setup globals for Jest environment
global.__DEV__ = true;

// Mock global.fetch agar unit test tidak melakukan request HTTP nyata ke Overpass API
global.fetch = jest.fn(async () => ({
  ok: true,
  json: async () => ({ elements: [] }),
}));

// Mock react-native ringan untuk test runner Node.js
jest.mock('react-native', () => ({
  Platform: {
    OS: 'android',
    select: (objs) => objs.android || objs.default,
  },
  Alert: {
    alert: jest.fn(),
  },
  Linking: {
    openSettings: jest.fn(),
    openURL: jest.fn(),
  },
  StyleSheet: {
    create: (styles) => styles,
  },
  View: 'View',
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  ScrollView: 'ScrollView',
  Modal: 'Modal',
  TextInput: 'TextInput',
  Image: 'Image',
  ActivityIndicator: 'ActivityIndicator',
  Pressable: 'Pressable',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  SafeAreaView: 'SafeAreaView',
  useWindowDimensions: jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
  Vibration: {
    vibrate: jest.fn(),
    cancel: jest.fn(),
  },
  Animated: {
    Value: jest.fn(() => ({ setValue: jest.fn() })),
    View: 'AnimatedView',
    timing: jest.fn(),
    sequence: jest.fn(),
    parallel: jest.fn(),
    loop: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
  },
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

// Mock react-native-maps
jest.mock('react-native-maps', () => ({
  __esModule: true,
  default: 'MapView',
  MapView: 'MapView',
  Marker: 'Marker',
  Callout: 'Callout',
  Circle: 'Circle',
  PROVIDER_GOOGLE: 'google',
}));

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: 'SafeAreaProvider',
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: jest.fn(() => ({ top: 24, bottom: 16, left: 0, right: 0 })),
}));

// Mock react-native-reanimated untuk environment Node/Jest
jest.mock('react-native-reanimated', () => {
  const mockEasing = {
    inOut: jest.fn(() => jest.fn()),
    out: jest.fn(() => jest.fn()),
    in: jest.fn(() => jest.fn()),
    ease: jest.fn(),
  };
  const mockFadeChain = {
    delay: jest.fn(() => mockFadeChain),
    duration: jest.fn(() => mockFadeChain),
  };
  return {
    __esModule: true,
    default: {
      View: 'AnimatedView',
      Text: 'AnimatedText',
      createAnimatedComponent: jest.fn((c) => c),
    },
    View: 'AnimatedView',
    Easing: mockEasing,
    FadeInDown: mockFadeChain,
    FadeIn: mockFadeChain,
    useSharedValue: jest.fn((initial) => ({ value: initial })),
    useAnimatedStyle: jest.fn((fn) => fn()),
    withSpring: jest.fn((val) => val),
    withTiming: jest.fn((val) => val),
    withRepeat: jest.fn((val) => val),
    withSequence: jest.fn((...vals) => vals[vals.length - 1]),
    cancelAnimation: jest.fn(),
  };
});

// Mock expo-secure-store
const mockSecureStoreMemory = new Map();

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 'AFTER_FIRST_UNLOCK',
  setItemAsync: jest.fn(async (key, value) => {
    mockSecureStoreMemory.set(key, value);
    return true;
  }),
  getItemAsync: jest.fn(async (key) => {
    return mockSecureStoreMemory.get(key) || null;
  }),
  deleteItemAsync: jest.fn(async (key) => {
    mockSecureStoreMemory.delete(key);
    return true;
  }),
}));

// Mock expo-file-system/legacy
const mockFileVaultFiles = new Map();

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///data/user/0/com.smarthealth.app/files/',
  getInfoAsync: jest.fn(async (uri) => {
    if (mockFileVaultFiles.has(uri)) {
      return { exists: true, isDirectory: false, size: 2048 };
    }
    return { exists: true, isDirectory: true };
  }),
  makeDirectoryAsync: jest.fn(async () => {}),
  copyAsync: jest.fn(async ({ from, to }) => {
    mockFileVaultFiles.set(to, 'mock_content');
  }),
  readAsStringAsync: jest.fn(async (uri) => {
    return mockFileVaultFiles.get(uri) || '[]';
  }),
  writeAsStringAsync: jest.fn(async (uri, content) => {
    mockFileVaultFiles.set(uri, content);
  }),
  deleteAsync: jest.fn(async (uri) => {
    mockFileVaultFiles.delete(uri);
  }),
}));

// Mock permissions
jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3, BestForNavigation: 6 },
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true, status: 'granted' })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  getLastKnownPositionAsync: jest.fn(async () => null),
  getCurrentPositionAsync: jest.fn(async () => ({
    coords: { latitude: -7.92488, longitude: 112.59974, accuracy: 5, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
    timestamp: Date.now(),
  })),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
}));

jest.mock('expo-image-picker', () => ({
  getCameraPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true, status: 'granted' })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  getMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true, status: 'granted' })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
}));

// Mock @supabase/supabase-js agar Jest berjalan offline & deterministik
const mockSupabaseChannel = {
  on: jest.fn().mockReturnThis(),
  subscribe: jest.fn().mockReturnThis(),
};
const mockSupabaseProfiles = new Map();
const mockSupabaseContacts = new Map();
let mockSupabaseCurrentUser = null;

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {
      signUp: jest.fn(async ({ email }) => {
        mockSupabaseCurrentUser = { id: 'user-test-1', email };
        return { data: { user: mockSupabaseCurrentUser, session: { access_token: 'tok' } }, error: null };
      }),
      signInWithPassword: jest.fn(async ({ email }) => {
        mockSupabaseCurrentUser = { id: 'user-test-1', email };
        return { data: { user: mockSupabaseCurrentUser, session: { access_token: 'tok' } }, error: null };
      }),
      signOut: jest.fn(async () => {
        mockSupabaseCurrentUser = null;
        return { error: null };
      }),
      getUser: jest.fn(async () => ({ data: { user: mockSupabaseCurrentUser }, error: null })),
    },
    from: jest.fn((table) => {
      if (table === 'hospitals') {
        return {
          select: jest.fn(async () => ({
            data: [
              {
                id: 'ID-MLG-UMM',
                name: 'RS Universitas Muhammadiyah Malang',
                short_name: 'RS UMM',
                address: 'Jl. Raya Tlogomas No.45, Malang',
                city: 'Malang',
                province: 'Jawa Timur',
                latitude: -7.92488,
                longitude: 112.59974,
                phone: '(0341) 561666',
                emergency_phone: '(0341) 561629',
                available_beds: 28,
                has_icu: true,
                has_trauma_center: true,
              },
            ],
            error: null,
          })),
        };
      }

      if (table === 'medical_profiles') {
        return {
          upsert: jest.fn(async (row) => {
            mockSupabaseProfiles.set(row.user_id, row);
            return { error: null };
          }),
          select: jest.fn(() => ({
            eq: jest.fn((_col, val) => ({
              maybeSingle: jest.fn(async () => ({
                data: mockSupabaseProfiles.get(val) ?? null,
                error: null,
              })),
            })),
          })),
        };
      }

      if (table === 'emergency_contacts') {
        return {
          delete: jest.fn(() => ({
            eq: jest.fn(async (_col, val) => {
              mockSupabaseContacts.set(val, []);
              return { error: null };
            }),
          })),
          insert: jest.fn(async (rows) => {
            if (Array.isArray(rows) && rows.length > 0) {
              mockSupabaseContacts.set(rows[0].user_id, rows);
            }
            return { error: null };
          }),
          select: jest.fn(() => ({
            eq: jest.fn(async (_col, val) => ({
              data: mockSupabaseContacts.get(val) ?? [],
              error: null,
            })),
          })),
        };
      }

      return {
        select: jest.fn(async () => ({ data: [], error: null })),
        insert: jest.fn(async () => ({ error: null })),
      };
    }),
    channel: jest.fn(() => mockSupabaseChannel),
    removeChannel: jest.fn(async () => {}),
  })),
}));
