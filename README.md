# Smart Health — Emergency Response System
## Aplikasi Tanggap Darurat Medis Berbasis LBS (SDG 3: Good Health & Well-Being)

---

## 📋 Deskripsi Proyek

**Smart Health** adalah aplikasi mobile tanggap darurat medis yang menghubungkan korban kecelakaan/darurat medis dengan relawan *first-responder* dan unit ambulans terdekat secara *real-time* berbasis **Location-Based Services (LBS)**.

> **Topik A** — Smart Health & Emergency Response System  
> **SDG 3**: Good Health & Well-Being  
> **Mata Kuliah**: Pemrograman Mobile  
> **Teknologi**: React Native (Expo SDK) + Zustand + react-native-maps + expo-location

---

## 🏗️ Arsitektur Sistem

```
Smart Health/
├── app/                          # Expo Router (entry points)
│   ├── _layout.tsx               # Root layout
│   └── index.tsx                 # Main entry → MapScreen
├── src/
│   ├── types/index.ts            # Global TypeScript types
│   ├── constants/index.ts        # Warna, konfigurasi, pesan
│   ├── store/
│   │   └── locationStore.ts      # Zustand UDF Store (Single Source of Truth)
│   ├── hooks/
│   │   └── useLocationTracking.ts # Custom Hook — Adaptive distanceInterval
│   ├── utils/
│   │   ├── haversine.ts          # Formulasi Haversine & komputasi spasial
│   │   └── mockData.ts           # Data mock ambulans & rumah sakit
│   ├── components/
│   │   └── map/
│   │       ├── AmbulanceMarker.tsx   # Custom marker ambulans
│   │       ├── HospitalMarker.tsx    # Custom marker RS + geofencing
│   │       └── UserLocationMarker.tsx # Marker lokasi pengguna + animasi
│   └── screens/
│       └── MapScreen.tsx         # Layar peta utama (Milestone 1)
├── __tests__/
│   ├── haversine.test.ts         # Unit test kalkulasi Haversine
│   └── locationStore.test.ts     # Unit test Zustand store
├── app.json                      # Konfigurasi Expo
├── package.json
├── tsconfig.json
└── babel.config.js
```

### Pola Arsitektur: UDF (Unidirectional Data Flow)

```
User Action
    ↓
Zustand Action (store/locationStore.ts)
    ↓
State Update (Single Source of Truth)
    ↓
Precision Selector → UI Re-render (hanya komponen yang subscribe)
```

---

## 🎯 Milestone Pengerjaan

### Milestone 1 — LBS & Interactive Mapping Engine (Pertemuan 9)
**Sub-CPMK 7**: Integrasi layanan berbasis lokasi (LBS), pemetaan interaktif, dan komputasi spasial pada aplikasi mobile.
- [x] Konfigurasi `react-native-maps` dan `expo-location`.
- [x] Custom Hook `useLocationTracking` dengan `distanceInterval` adaptif (1m / 10m / 50m).
- [x] Custom Markers ambulans & rumah sakit serta kalkulasi jarak lurus menggunakan **Formulasi Haversine**.

---

### Milestone 2 — Offline-First Architecture & Secure Storage Integration (Pertemuan 10)
**Sub-CPMK 8**: Penyimpanan terenkripsi hardware-backed dan pengelolaan berkas lokal berbasis Scoped Storage.
- [x] **Integrasi `expo-secure-store`**: Enkripsi data sensitif (NIK, Nama Lengkap, Golongan Darah, Alergi, Riwayat Penyakit, PIN Keamanan) langsung di Android Keystore / iOS Keychain.
- [x] **Integrasi `expo-file-system`**: Penanganan dokumen & berkas medis (KTP, BPJS, Resep) dalam direktori `documentDirectory` (Scoped Storage Sandbox) yang terisolasi dari aplikasi lain.
- [x] **Penanganan Runtime Permissions Just-In-Time (JIT)**: Alur perizinan Lokasi, Kamera, dan Galeri yang hanya diminta secara kontekstual tepat saat fitur bersangkutan digunakan, dilengkapi dialog edukasi izin.
- [x] **Offline-First Emergency Contacts Hub**: Buku kontak darurat lokal yang dapat diakses seketika saat darurat tanpa koneksi internet.

---

### Milestone 3 — Real-Time Data Pipeline & Background Task Processing (Pertemuan 11)
**Sub-CPMK 9**: Mengelola alur data reaktif tingkat lanjut menggunakan RxJS dan penanganan *event background*.
- [x] **RxJS Reactive Search & Filter Pipeline**: Implementasi `debounceTime`, `distinctUntilChanged`, `switchMap`, dan `catchError` pada pencarian & filter faskes/ambulans (`src/services/reactiveSearchPipeline.ts`, `src/hooks/useReactiveFacilitySearch.ts`).
- [x] **Integrasi Pembaruan Data Real-Time**: Stream telemetri berbasis WebSocket & RxJS Observable yang memperbarui posisi ambulans, ETA Haversine, serta ketersediaan bed IGD secara langsung (`src/services/realtimeEmergencyStream.ts`).
- [x] **Graceful Offline Fallbacks & Background Sync**: Penanganan kondisi koneksi terputus dengan fallback snapshot terenkripsi, antrean outbox SOS otomatis saat offline, dan penyesuaian siklus `AppState` foreground/background (`src/services/offlineFallbackCache.ts`, `src/hooks/useRealtimePipeline.ts`).

---

### Milestone 4 — Advanced UI Polish, Animations & Responsiveness (Pertemuan 12)
**Sub-CPMK 10**: Merancang antarmuka mobile yang responsif, inklusif, dan berkinerja tinggi.
- [x] **Flexbox Responsif & Rotasi Layar**: Custom hook `useResponsiveLayout` berbasis `useWindowDimensions` (`src/hooks/useResponsiveLayout.ts`) untuk beradaptasi otomatis antara mode Portrait, Landscape (split-view radar & grid 4 kolom), dan layar Tablet/Web.
- [x] **Animasi & Mikro-Interaksi (`react-native-reanimated`)**: Implementasi `AnimatedPressableScale`, `ReanimatedPanicPulse`, `AnimatedRadarDot`, dan `FadeInCard` (`src/components/ui/AnimatedInteractions.tsx`) di UI thread menggunakan `useSharedValue`, `useAnimatedStyle`, `withSpring`, `withTiming`, dan `withRepeat`.
- [x] **SafeAreaProvider, KeyboardAvoidingView & Skeleton Loaders**: Pengelolaan inset aman (`SafeAreaProvider` + `useSafeAreaInsets`), proteksi input dari keyboard (`KeyboardAvoidingView` pada form `MedicalVaultModal` dan `MapScreen`), serta `SkeletonLoader` beranimasi (`src/components/ui/SkeletonLoader.tsx`) saat memuat data awal.

---

### Milestone 5 — AI Vibe Coding Refactoring, 16ms Profiling & Memory Leak Audit (Pertemuan 13)
**Sub-CPMK 11**: Audit arsitektural, optimasi performa 60 FPS (*16-Millisecond Mandate*), dan evaluasi etika engineering (AIK).
- [x] **Architect's Audit Protocol — Check 1 (Explicit Error Handling & Permissions)**: Taksonomi error eksplisit (`src/utils/errorHandler.ts`), proteksi `safeOpenEmergencyDialer` tanpa *silent catch*, `AppErrorBoundary` global (`src/components/ui/AppErrorBoundary.tsx`) pada `app/_layout.tsx` dengan akses panggilan darurat 119, serta validasi Just-In-Time permissions.
- [x] **Architect's Audit Protocol — Check 2 (Graceful Fallbacks & Skeleton UI)**: Integrasi `SkeletonLoader` pada fase muat awal dan sinkronisasi, serta pembedaan status `ONLINE` / `RECONNECTING` / `OFFLINE_FALLBACK` beserta antrean outbox SOS aman.
- [x] **Architect's Audit Protocol — Check 3 (Unsubscribe & Cleanup — Zero Memory Leak)**: Pembatalan animasi UI thread (`cancelAnimation`) saat unmount pada `AnimatedInteractions.tsx` & `SkeletonLoader.tsx`, penutupan `BehaviorSubject` & RxJS `Subscription` di `useReactiveFacilitySearch.ts`, serta pembersihan handler WebSocket & Supabase Realtime channel di `realtimeEmergencyStream.ts`.
- [x] **16-Millisecond Mandate Profiling**: Penerapan selektif `React.memo`, `useMemo`, dan `useCallback` pada komponen peta (`HospitalMarker`, `AmbulanceMarker`, `UserLocationMarker`), layar utama (`HomeScreen`, `MapScreen`, `FirstAidScreen`), dan komponen UI real-time untuk mencegah *re-render* berlebih saat update GPS tiap detik.

---

## ⚙️ Panduan Instalasi & Menjalankan

### Prasyarat
- Node.js ≥ 18
- Expo CLI (`npm install -g expo-cli`)
- Expo Go App di smartphone (Android/iOS)

### Langkah Instalasi

```bash
# 1. Clone repository
git clone <url-repository>
cd "Smart Health"

# 2. Install dependencies
npm install

# 3. Jalankan development server
npx expo start

# 4. Scan QR code dengan Expo Go app
```

### Menjalankan Tests

```bash
npm test
```

---

## 🔑 Fitur Utama (Milestone 1)

### 1. Tracking Lokasi Adaptif
Hook `useLocationTracking` menggunakan `distanceInterval` yang adaptif berdasarkan situasi:
- **IDLE**: 50 meter / 30 detik (hemat baterai)
- **NORMAL**: 10 meter / 5 detik (penggunaan sehari-hari)
- **EMERGENCY**: 1 meter / 1 detik (presisi maksimal saat darurat)

### 2. Formulasi Haversine
Kalkulasi jarak lurus antara dua koordinat GPS menggunakan formula:

```
a = sin²(Δlat/2) + cos(lat₁)·cos(lat₂)·sin²(Δlon/2)
c = 2·atan2(√a, √(1−a))
d = R·c     (R = 6371 km)
```

### 3. Geofencing Rumah Sakit
Lingkaran geofencing radius **5 km** di sekitar setiap rumah sakit. Saat pengguna masuk zona, marker berubah warna dan notifikasi muncul.

### 4. One-Tap Panic Button
Tombol besar di tengah bawah layar — satu ketukan langsung:
- Mengubah tracking ke mode **EMERGENCY** (distanceInterval: 1m)
- Mengaktifkan animasi pulse merah
- Menampilkan info ambulans terdekat & ETA
- Menghubungi nomor darurat 119

---

## 👥 Pembagian Peran Kelompok

| Peran | Fokus |
|-------|-------|
| **Anggota 1** — Lead System Architect | Zustand UDF Store, arsitektur global, TypeScript types |
| **Anggota 2** — Lead Frontend Specialist | UI MapScreen, komponen marker, styling |
| **Anggota 3** — Lead Spatial/LBS Engineer | Haversine, Geofencing, expo-location integration |

---

## 📦 Dependencies Utama

| Package | Versi | Fungsi |
|---------|-------|--------|
| `expo` | ~52.0.0 | Framework React Native |
| `react-native-maps` | 1.18.0 | Peta interaktif |
| `expo-location` | ~18.0.0 | LBS & GPS tracking |
| `zustand` | ^5.0.0 | State management (UDF) |
| `expo-secure-store` | ~14.0.0 | Enkripsi data sensitif (Milestone 2) |
| `rxjs` | ^7.8.1 | Reactive pipeline (Milestone 3) |

---

*Dikerjakan dengan Antigravity IDE — AI Vibe Coding Engine*  
*Nilai AIK: Ikhlas, Itqan (cermat & sempurna), Amanah*

