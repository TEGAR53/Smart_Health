# Smart Health (SDG 3) — Emergency Response & Indonesian Hospital Radar

**Smart Health** adalah aplikasi mobile tanggap darurat medis berbasis **React Native (Expo SDK 58)** yang menghubungkan masyarakat di seluruh Indonesia dengan rumah sakit rujukan terdekat, unit ambulans *real-time*, paspor medis terenkripsi *offline-first*, serta panduan pertolongan pertama (P3K) dalam kerangka **SDG 3 (*Good Health & Well-Being*)**.

> **Topik A** — Smart Health & Emergency Response System  
> **Program Studi** — Teknik Informatika (Pemrograman Mobile)  
> **Stack Utama** — Expo SDK 58 · React Native 0.88 · TypeScript · Zustand · RxJS 7 · Reanimated 4 · Supabase (PostgreSQL + Realtime + Auth RLS)

---

## 1. Arsitektur & Separation of Concerns

Aplikasi dibangun menggunakan pola **Unidirectional Data Flow (UDF)** dan pemisahan tanggung jawab (*Separation of Concerns*) antara layer presentasi (UI), hooks reaktif, services/storage, serta state global:

```text
Smart Health/
├── app/                                 # Expo Router Entry Points
│   ├── _layout.tsx                      # Root SafeAreaProvider, AppErrorBoundary & StatusBar
│   └── index.tsx                        # Entry route → MainNavigator
├── src/
│   ├── components/
│   │   ├── map/                         # Komponen Peta Interaktif & Marker
│   │   │   ├── AmbulanceMarker.tsx      # Custom marker ambulans + tag ETA (React.memo)
│   │   │   ├── HospitalMarker.tsx       # Marker RS + label nama/jarak & geofence terpilih
│   │   │   ├── UserLocationMarker.tsx   # Marker GPS pengguna dengan pulse darurat
│   │   │   └── react-native-maps.web.tsx # Web compatibility shim untuk browser
│   │   ├── medical/
│   │   │   └── MedicalVaultModal.tsx    # Modal 4 tab (Rekam Medis, Kontak, Brankas, Cloud Backup)
│   │   ├── realtime/
│   │   │   ├── FacilitySearchPanel.tsx  # Input & chip filter pencarian reaktif RxJS
│   │   │   └── RealtimeStatusBanner.tsx # Indikator ONLINE / RECONNECTING / OFFLINE FALLBACK
│   │   └── ui/
│   │       ├── AnimatedInteractions.tsx # AnimatedPressableScale, ReanimatedPanicPulse, RadarDot
│   │       ├── AppErrorBoundary.tsx     # Global Error Boundary + tombol darurat 119
│   │       └── SkeletonLoader.tsx       # SkeletonBlock, FacilityCardSkeleton, MedicalVaultSkeleton
│   ├── constants/
│   │   └── index.ts                     # Theme Light/Dark, radius geofence, nomor darurat nasional
│   ├── hooks/
│   │   ├── useLocationTracking.ts       # Hardware LBS Hook (adaptive distanceInterval & cleanup)
│   │   ├── useReactiveFacilitySearch.ts # Hook RxJS search pipeline + auto complete on unmount
│   │   ├── useRealtimePipeline.ts       # Orkestrasi stream real-time & listener AppState background
│   │   └── useResponsiveLayout.ts       # Viewport engine reaktif berbasis useWindowDimensions
│   ├── screens/
│   │   ├── MainNavigator.tsx            # Root tab navigation + SafeAreaInsets + preload offline/auth
│   │   ├── HomeScreen.tsx               # Dashboard utama (GPS, Hero SOS, menu cepat, quick dial)
│   │   ├── MapScreen.tsx                # Radar peta Indonesia (2km/5km rings, split landscape dock)
│   │   └── FirstAidScreen.tsx           # Panduan P3K lapangan (CPR, pendarahan, tersedak, luka bakar)
│   ├── services/
│   │   ├── fileVault.ts                 # Scoped Storage sandbox documentDirectory (expo-file-system)
│   │   ├── offlineFallbackCache.ts      # Snapshot cache & antrean outbox SOS offline persisten
│   │   ├── overpassHospitalRadar.ts     # Pemindaian RS nyata Indonesia via OpenStreetMap Overpass
│   │   ├── permissionManager.ts         # Just-In-Time (JIT) Runtime Permissions
│   │   ├── reactiveSearchPipeline.ts    # RxJS Pipeline (debounceTime, distinctUntilChanged, switchMap)
│   │   ├── realtimeEmergencyStream.ts   # Stream telemetri + WebSocket + Supabase Realtime + re-anchor GPS
│   │   ├── secureStorage.ts             # Enkripsi hardware-backed (expo-secure-store)
│   │   └── supabaseClient.ts            # Klien Supabase, Realtime channel, Auth & RLS Backup/Restore
│   ├── store/
│   │   └── locationStore.ts             # Zustand UDF Store (Single Source of Truth + Selectors)
│   ├── types/
│   │   └── index.ts                     # Kontrak TypeScript terpadu (M1–M5)
│   └── utils/
│       ├── errorHandler.ts              # Taksonomi error eksplisit & safeOpenEmergencyDialer
│       ├── haversine.ts                 # Formula Haversine, geofencing, ETA, dan bearing
│       ├── indonesiaHospitalsData.ts    # Direktori 26 RS nyata Indonesia (termasuk RS UMM Malang)
│       └── mockData.ts                  # Penggabungan direktori RS nasional, OSM live & ambulans
├── supabase/
│   └── schema.sql                       # Skema PostgreSQL, seed 26 RS Indonesia, Realtime & RLS
├── __tests__/                           # Suite Pengujian Unit & Audit (Jest)
│   ├── haversine.test.ts                # Pengujian spasial Haversine & geofencing
│   ├── locationStore.test.ts            # Pengujian Zustand UDF Store
│   ├── milestone2.test.ts               # Pengujian SecureStore, FileVault & JIT Permissions
│   ├── milestone3.test.ts               # Pengujian RxJS pipeline, Offline Fallback, GPS re-anchor & Supabase
│   ├── milestone4.test.ts               # Pengujian responsivitas layar, Reanimated & Skeleton
│   └── milestone5.test.ts               # Pengujian ErrorBoundary, errorHandler, Zero-Leak & React.memo
├── app.json                             # Konfigurasi Expo (orientation: default, izin lokasi)
├── jest.config.js & jest.setup.js       # Konfigurasi & mock environment Jest
└── .env.example                         # Template kredensial Supabase (EXPO_PUBLIC_*)
```

### Alur Data Unidirectional (UDF) & Reactive Pipeline

```text
User Action / GPS Hardware / Supabase Realtime
       ↓
Hooks (useLocationTracking / useRealtimePipeline / useReactiveFacilitySearch)
       ↓
RxJS Pipeline & Services (Haversine, Offline Fallback Cache, Error Handler)
       ↓
Zustand Store (src/store/locationStore.ts — Single Source of Truth)
       ↓
Precision Selectors → Memoized UI (React.memo + Reanimated UI Thread)
```

---

## 2. Kontrak API & Pembagian Peran Tim

### Anggota 1: Tegar — *Lead System Architect, Reactive Pipeline & Backend Security*
- **Tanggung Jawab:**
  - **P9 (Milestone 1):** Perancangan kontrak TypeScript (`src/types/index.ts`), arsitektur Zustand UDF Store (`src/store/locationStore.ts`), dan orkestrasi adaptive GPS tracking (`useLocationTracking.ts`).
  - **P10 (Milestone 2):** Implementasi penyimpanan terenkripsi hardware-backed (`secureStorage.ts`) dan manajemen berkas sandbox (`fileVault.ts`).
  - **P11 (Milestone 3):** Perancangan RxJS Search Pipeline (`reactiveSearchPipeline.ts`, `useReactiveFacilitySearch.ts`), `RealtimeEmergencyStreamManager` (`realtimeEmergencyStream.ts`), *graceful offline fallbacks* & outbox sync (`offlineFallbackCache.ts`), penanganan *background AppState* (`useRealtimePipeline.ts`), perbaikan *GPS re-anchoring* untuk SOS lokal, serta integrasi **Supabase PostgreSQL, Realtime, Auth & RLS** (`supabaseClient.ts`, `supabase/schema.sql`).
  - **P12 (Milestone 4):** Pembuatan hook responsif `useResponsiveLayout.ts`, perbaikan layout *split-view landscape* pada `MapScreen.tsx`, instalasi `react-native-reanimated`, pembangunan `AnimatedInteractions.tsx` & `SkeletonLoader.tsx`, serta perbaikan centering tombol SOS.
  - **P13 (Milestone 5):** Pelaksanaan **Architect's Audit Protocol**, pembuatan `errorHandler.ts` & `AppErrorBoundary.tsx`, audit *Zero Memory Leak* (`cancelAnimation`, `input$.complete()`, `WebSocket` teardown), serta penyusunan suite pengujian `__tests__/milestone2.test.ts` s.d. `milestone5.test.ts`.

### Anggota 2: Gilbert — *Frontend UI Specialist, Animations & Theme Consistency*
- **Tanggung Jawab:**
  - **P9–P10:** Penyusunan antarmuka dashboard `HomeScreen.tsx`, halaman panduan darurat `FirstAidScreen.tsx`, serta antarmuka 4 tab pada `MedicalVaultModal.tsx` (Rekam Medis, Kontak Offline, Brankas Dokumen dengan zoom layar penuh, dan tab Backup Cloud opsional).
  - **P11:** Integrasi komponen `FacilitySearchPanel.tsx` dan `RealtimeStatusBanner.tsx` ke dalam halaman Beranda dan Radar Peta.
  - **P12–P13:** Integrasi *Reanimated micro-interactions* dan `SkeletonLoader` pada `HomeScreen` dan `MedicalVaultModal`, penerapan grid 2 kolom *landscape* pada `FirstAidScreen`, konsistensi palet Light Mode & Dark Mode di seluruh komponen, serta penerapan selektif `React.memo`, `useMemo`, dan `useCallback` pada komponen UI.

### Anggota 3: Gilang — *Spatial Data, Hardware Permissions & QA Testing*
- **Tanggung Jawab:**
  - **P9–P10:** Implementasi kalkulasi spasial (`haversine.ts`), komponen marker peta (`HospitalMarker.tsx`, `AmbulanceMarker.tsx`, `UserLocationMarker.tsx`), dan alur perizinan *Just-In-Time* (`permissionManager.ts`).
  - **P11:** Penyusunan dan verifikasi koordinat direktori 26 rumah sakit Indonesia (`indonesiaHospitalsData.ts`, termasuk **RS Universitas Muhammadiyah Malang**) serta pemindaian rumah sakit sekitar via OpenStreetMap (`overpassHospitalRadar.ts`) dan web shim (`react-native-maps.web.tsx`).
  - **P12–P13:** Penyesuaian konfigurasi rotasi layar (`app.json`), penanganan `SafeAreaInsets` pada `MainNavigator.tsx`, pemeliharaan mock test pada `jest.setup.js`, serta pengujian manual pada perangkat fisik Expo Go (rotasi layar, mode offline, dan validasi Supabase Table Editor) dan dokumentasi proyek (`README.md`).

---

## 3. Protokol Keamanan, Privasi & Etika Engineering (AIK)

- **Foreground Permission & JIT Flow:** Izin Lokasi, Kamera, dan Galeri diminta secara kontekstual tepat saat fitur digunakan melalui `permissionManager.ts` (tidak meminta izin kamera/galeri saat awal buka aplikasi). Jika ditolak permanen, pengguna diarahkan dengan dialog menuju `Linking.openSettings()`.
- **Zero NIK Exposure pada Sinyal Publik:** Saat tombol **PANIC SOS** ditekan, helper `buildSafeSosMedicalSummary` hanya mengirimkan nama panggilan, golongan darah, alergi, dan riwayat penyakit kronis ke tabel `sos_dispatches` — **NIK dan nomor BPJS tidak pernah disertakan** pada payload SOS publik.
- **Row Level Security (RLS) & Zero Secret Exposure:** Hanya `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` yang dipakai di aplikasi; berkas `.env` diabaikan oleh `.gitignore`. Tabel pribadi `medical_profiles` dan `emergency_contacts` dikunci ketat menggunakan RLS `auth.uid() = user_id`.
- **Akses Darurat Tanpa Login (*Ikhlas* & *Amanah*):** Radar RS Indonesia, Panduan P3K, PANIC SOS, dan Paspor Medis Lokal tetap bisa langsung digunakan tanpa wajib login agar tidak menghambat kondisi kritis; login Supabase Auth disediakan secara opsional hanya untuk fitur *cloud backup/restore*.
- **Global Crash Protection:** `AppErrorBoundary.tsx` menangkap error render tak terduga dan tetap menyediakan akses cepat **📞 Hubungi Ambulans 119**.

---

## 4. Cara Instalasi, Setup Supabase & Menjalankan

### Langkah 1: Instalasi Dependencies
```bash
npm install --legacy-peer-deps
```

### Langkah 2: Konfigurasi Environment & Database Supabase
1. Salin `.env.example` menjadi `.env`, lalu isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari project Supabase Anda.
2. Buka **Supabase Dashboard → SQL Editor → New query**, salin isi [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run** untuk membuat tabel (`hospitals`, `ambulances`, `sos_dispatches`, `medical_profiles`, `emergency_contacts`), mengisi 26 RS Indonesia (termasuk RS UMM), serta mengaktifkan RLS dan Supabase Realtime.

### Langkah 3: Menjalankan Aplikasi & Verifikasi
```bash
# Jalankan Metro Bundler dengan cache bersih (Android/iOS Expo Go & Web)
npx expo start -c

# Pengecekan tipe statis TypeScript
npx tsc --noEmit

# Menjalankan seluruh suite unit test & audit (6 test suites)
npm test
```

---

## 5. Milestone 1 (Pertemuan 9) — LBS & Interactive Mapping Engine
*Sub-CPMK 7: Integrasi layanan berbasis lokasi (LBS), pemetaan interaktif, dan komputasi spasial.*

- **Adaptive Tracking (`useLocationTracking.ts`):** Mengatur `distanceInterval` dan `timeInterval` adaptif (`IDLE`: 50m/30s, `NORMAL`: 10m/5s, `EMERGENCY`: 1m/1s) dengan `getLastKnownPositionAsync()` untuk kunci lokasi instan serta pembersihan `subscription.remove()` saat unmount.
- **Komputasi Spasial Haversine (`haversine.ts`):** Menghitung jarak lurus GPS, estimasi waktu tiba (ETA), bearing sudut arah, dan status geofence radius **5 km**.
- **Radar Rumah Sakit Indonesia:** Menampilkan cincin radar konsentris 2 km & 5 km di sekitar pengguna, label nama dan jarak langsung di pin RS (`HospitalMarker`), dukungan **Web Mode** (`react-native-maps.web.tsx`), serta cakupan cepat **Sekitar Saya**, **RS UMM Malang**, dan **Se-Indonesia**.

---

## 6. Milestone 2 (Pertemuan 10) — Offline-First Architecture & Secure Storage
*Sub-CPMK 8: Penyimpanan terenkripsi hardware-backed dan pengelolaan berkas lokal berbasis Scoped Storage.*

### 6.1 Matriks Klasifikasi Data

| Jenis Data | Lokasi Penyimpanan | Mekanisme Keamanan |
| :--- | :--- | :--- |
| **NIK, Profil Medis, PIN Keamanan, Sesi Auth** | `expo-secure-store` (`secureStorage.ts`) | Dienkripsi *hardware-backed* via Android Keystore / iOS Keychain (dengan opsi `AFTER_FIRST_UNLOCK`). Fallback web terenkripsi base64. |
| **Kontak Darurat Offline-First** | `expo-secure-store` (`smarthealth_sec_emergency_contacts_v1`) | Tersedia seketika saat offline tanpa koneksi internet. |
| **Foto KTP, BPJS, Resep & Dokumen Medis** | `expo-file-system/legacy` (`documentDirectory/medical_vault/`) | Disimpan di *sandbox* privat aplikasi yang diisolasi OS (*Scoped Storage*), lengkap dengan metadata `vault_metadata.json` & viewer layar penuh. |
| **Backup Cloud Opsional** | Supabase (`medical_profiles`, `emergency_contacts`) | Hanya disinkronkan jika user login secara sukarela dan dilindungi RLS `auth.uid() = user_id`. |

### 6.2 Pengujian Milestone 2
Diverifikasi melalui `__tests__/milestone2.test.ts` yang mencakup simpan/muat rekam medis & kontak terenkripsi, validasi PIN, operasi dokumen pada `documentDirectory`, serta alur izin *Just-In-Time*.

---

## 7. Milestone 3 (Pertemuan 11) — Real-Time Data Pipeline & Background Task Processing
*Sub-CPMK 9: Mengelola alur data reaktif tingkat lanjut menggunakan RxJS dan penanganan event background.*

- **RxJS Search & Filter Pipeline (`reactiveSearchPipeline.ts`, `useReactiveFacilitySearch.ts`):** Menggunakan operator `map` → `debounceTime` → `distinctUntilChanged` → `switchMap` → `catchError` untuk menyaring rumah sakit se-Indonesia dan unit ambulans tanpa *race condition*. Mendukung pembatalan timer pencarian asinkron lama secara otomatis ketika input baru masuk.
- **Integrasi Real-Time Multi-Sumber (`realtimeEmergencyStream.ts`, `supabaseClient.ts`, `overpassHospitalRadar.ts`):** Menggabungkan **Supabase Realtime (`postgres_changes`)**, pemindaian **OpenStreetMap Overpass API**, dan stream telemetri periodik dengan penjangkaran GPS otomatis (`syncWithUserLocation`) agar data SOS selalu terkunci pada kota posisi pengguna saat itu (misal Malang → **RS Universitas Muhammadiyah Malang**).
- **Graceful Offline Fallbacks & AppState Background (`offlineFallbackCache.ts`, `useRealtimePipeline.ts`):**
  - Saat koneksi terputus (`OFFLINE_FALLBACK`), aplikasi beralih mulus ke snapshot cache lokal dan tetap menghitung jarak Haversine secara offline.
  - Sinyal SOS saat offline masuk ke `offlineQueue` dan tersinkron otomatis ke tabel `sos_dispatches` (`flushOfflineQueue()`) ketika jaringan pulih.
  - Listener `AppState` menurunkan frekuensi interval telemetri saat aplikasi masuk *background* (15 detik) dan memicu *resync* + *flush* antrean saat kembali aktif (*foreground*).
- **Pengujian:** Diverifikasi pada `__tests__/milestone3.test.ts` (RxJS debounce/distinct/switchMap, simulasi offline-to-online outbox flush, transisi `AppState`, akurasi RS UMM & cakupan nasional, serta mock Supabase Auth & RLS).

---

## 8. Milestone 4 (Pertemuan 12) — Advanced UI Polish, Animations & Responsiveness
*Sub-CPMK 10: Merancang antarmuka mobile yang responsif, inklusif, dan berkinerja tinggi.*

- **Viewport Responsif & Rotasi Layar (`useResponsiveLayout.ts`, `app.json`):** Menggunakan `useWindowDimensions()` secara reaktif (`computeResponsiveMetrics`) untuk menyesuaikan layout pada *compact phone*, *portrait*, *landscape*, dan tablet:
  - `HomeScreen`: Grid layanan 2 kolom (*portrait*) ↔ 4 kolom (*landscape*), Hero SOS horizontal saat *landscape*.
  - `MapScreen`: *Split-view* peta penuh di kiri + *scrollable side dock* di kanan saat *landscape*, serta kontrol pencarian *collapsible* di *portrait*.
  - `FirstAidScreen`: Daftar langkah 1 kolom (*portrait*) ↔ 2 kolom (*landscape*).
- **Animasi `react-native-reanimated` 4.x (`AnimatedInteractions.tsx`):** `AnimatedPressableScale` (*withSpring* + pemisahan outer/inner style agar konten tetap center), `ReanimatedPanicPulse`, `AnimatedRadarDot`, dan `FadeInCard`.
- **`SafeAreaProvider`, `KeyboardAvoidingView` & `Skeleton Loaders`:** Root dibungkus `SafeAreaProvider` dengan `<StatusBar>` adaptif Light/Dark Mode; `MainNavigator` memakai `useSafeAreaInsets()`; `MedicalVaultModal` dan `MapScreen` memakai `KeyboardAvoidingView` + `keyboardShouldPersistTaps="handled"`; serta `SkeletonLoader.tsx` (`SkeletonBlock`, `FacilityCardSkeleton`, `MedicalVaultSkeleton`) untuk loading state awal.
- **Pengujian:** Diverifikasi pada `__tests__/milestone4.test.ts`.

---

## 9. Milestone 5 (Pertemuan 13) — Refactoring, 16ms Profiling & Memory Leak Audit
*Sub-CPMK 11: Audit arsitektural, optimasi performa 60 FPS, dan evaluasi etika engineering (AIK).*

### Matriks Architect's Audit Protocol

| Check Audit | Fokus Pemeriksaan | Implementasi & Bukti Verifikasi |
| :--- | :--- | :--- |
| **Check 1: Explicit Error Handling** | Penghapusan *silent catch*, proteksi error render, klasifikasi error aman | `src/utils/errorHandler.ts` (`classifyAppError`, `safeOpenEmergencyDialer`), `src/components/ui/AppErrorBoundary.tsx` pada `app/_layout.tsx`, `try/catch` + `isMounted` di `MainNavigator.tsx` |
| **Check 2: Graceful Fallbacks & Skeleton** | Pemisahan state loading, refreshing, cache lokal, dan antrean offline | `SkeletonLoader.tsx`, `RealtimeStatusBanner.tsx` (`ONLINE` / `RECONNECTING` / `OFFLINE_FALLBACK`), `offlineFallbackCache.ts` |
| **Check 3: Zero Memory Leak & Cleanup** | Pelepasan timer, animasi UI thread, RxJS Subject, WebSocket, & listener | `cancelAnimation(...)` pada cleanup `AnimatedInteractions.tsx` & `SkeletonLoader.tsx`, `input$.complete()` di `useReactiveFacilitySearch.ts`, nulling callback & `ws.close()` di `RealtimeEmergencyStreamManager.stop()`, `subscription.remove()` di `useLocationTracking.ts` |
| **16-Millisecond Mandate** | Mengurangi *unnecessary re-render* saat update GPS berkala | `React.memo` pada 15 layar/komponen utama + marker peta, `useMemo` untuk tema/style/hasil search, `useCallback` untuk stabilitas handler (`__tests__/milestone5.test.ts`) |

---

## 10. Dependencies Utama & Status Pengujian

| Package | Versi (`package.json`) | Peran Utama |
| :--- | :--- | :--- |
| `expo` / `react-native` | `^58.0.23` / `0.88.1` | Framework inti React Native SDK 58 |
| `react-native-maps` | `1.29.11` | Peta interaktif & marker (native + web shim) |
| `expo-location` | `~58.0.20` | Tracking GPS adaptif foreground |
| `expo-secure-store` | `~58.0.2` | Enkripsi hardware-backed Keystore / Keychain |
| `expo-file-system` | `~58.0.13` | Scoped Storage sandbox `documentDirectory` |
| `zustand` | `^5.0.0` | State management UDF global |
| `rxjs` | `^7.8.1` | Reactive search pipeline & stream telemetri |
| `@supabase/supabase-js` | `^2.120.0` | PostgreSQL, Realtime subscriptions, Auth & RLS backup |
| `react-native-reanimated` | `4.7.1` (+ `worklets 0.13.0`) | Animasi & mikro-interaksi UI thread 60 FPS |
| `react-native-safe-area-context` | `~5.11.1` | SafeAreaProvider & dynamic safe insets |

### Status Verifikasi Terbaru
- `npx tsc --noEmit`: **Lulus (0 error)**
- `npm test` (`jest --watchAll=false`): **6 test suites passed, 68 tests passed** (`haversine.test.ts`, `locationStore.test.ts`, `milestone2.test.ts`, `milestone3.test.ts`, `milestone4.test.ts`, `milestone5.test.ts`).

---
*Dikembangkan dengan prinsip AIK: **Ikhlas**, **Itqan** (cermat & sempurna), dan **Amanah**.*
