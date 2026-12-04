-- ============================================================
-- supabase/schema.sql
-- Skema Database PostgreSQL + Supabase Realtime + RLS Policies
-- Aplikasi: Smart Health — Tanggap Darurat Medis Se-Indonesia
--
-- CARA PAKAI:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query
-- 2. Paste seluruh isi file ini lalu klik RUN
-- ============================================================

-- 1. TABEL RUMAH SAKIT SE-INDONESIA
CREATE TABLE IF NOT EXISTS public.hospitals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Indonesia',
  province TEXT NOT NULL DEFAULT 'Indonesia',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  phone TEXT NOT NULL DEFAULT '119',
  emergency_phone TEXT NOT NULL DEFAULT '119',
  available_beds INTEGER NOT NULL DEFAULT 10,
  has_icu BOOLEAN NOT NULL DEFAULT TRUE,
  has_trauma_center BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. TABEL UNIT AMBULANS REAL-TIME
CREATE TABLE IF NOT EXISTS public.ambulances (
  id TEXT PRIMARY KEY,
  plate_number TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'ON_MISSION', 'RETURNING', 'OFFLINE')),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  hospital_id TEXT REFERENCES public.hospitals(id) ON DELETE SET NULL,
  hospital_name TEXT NOT NULL,
  phone_number TEXT NOT NULL DEFAULT '119',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TABEL DISPATCH SINYAL DARURAT SOS (PANIC BUTTON)
CREATE TABLE IF NOT EXISTS public.sos_dispatches (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL DEFAULT 'PANIC_DISPATCH',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  nearest_hospital_id TEXT,
  nearest_ambulance_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RESPONDED', 'RESOLVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. AKTIFKAN ROW LEVEL SECURITY (RLS)
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ambulances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_dispatches ENABLE ROW LEVEL SECURITY;

-- Policy Baca Publik (agar masyarakat seluruh Indonesia bisa melihat radar RS & ambulans)
DROP POLICY IF EXISTS "Public read hospitals" ON public.hospitals;
CREATE POLICY "Public read hospitals"
  ON public.hospitals FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read ambulances" ON public.ambulances;
CREATE POLICY "Public read ambulances"
  ON public.ambulances FOR SELECT
  TO anon, authenticated
  USING (true);

-- Policy SOS Dispatch (masyarakat bisa mengirim sinyal darurat SOS & membaca status)
DROP POLICY IF EXISTS "Public insert sos_dispatches" ON public.sos_dispatches;
CREATE POLICY "Public insert sos_dispatches"
  ON public.sos_dispatches FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read sos_dispatches" ON public.sos_dispatches;
CREATE POLICY "Public read sos_dispatches"
  ON public.sos_dispatches FOR SELECT
  TO anon, authenticated
  USING (true);

-- 5. AKTIFKAN SUPABASE REALTIME UNTUK TABEL RADAR & SOS
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'hospitals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.hospitals;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'ambulances'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ambulances;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'sos_dispatches'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.sos_dispatches;
  END IF;
END $$;

-- 6. SEED DATA RUMAH SAKIT NYATA SE-INDONESIA (TERMASUK RS UMM MALANG)
INSERT INTO public.hospitals (
  id, name, short_name, address, city, province, latitude, longitude, phone, emergency_phone, available_beds, has_icu, has_trauma_center
) VALUES
  ('ID-MLG-UMM', 'RS Universitas Muhammadiyah Malang', 'RS UMM', 'Jl. Raya Tlogomas No.45, Landungsari, Kec. Dau, Malang', 'Malang', 'Jawa Timur', -7.92488, 112.59974, '(0341) 561666', '(0341) 561629', 28, true, true),
  ('ID-MLG-RSSA', 'RSUD Dr. Saiful Anwar (RSSA)', 'RSSA Malang', 'Jl. Jaksa Agung Suprapto No.2, Klojen, Kota Malang', 'Malang', 'Jawa Timur', -7.9702, 112.6322, '(0341) 362101', '119', 45, true, true),
  ('ID-MLG-RSUB', 'RS Universitas Brawijaya (RSUB)', 'RS UB', 'Jl. Soekarno Hatta, Lowokwaru, Kota Malang', 'Malang', 'Jawa Timur', -7.9465, 112.6155, '(0341) 403000', '(0341) 403000', 24, true, false),
  ('ID-MLG-LAVALETTE', 'RS Lavalette Malang', 'RS Lavalette', 'Jl. W.R. Supratman No.10, Klojen, Kota Malang', 'Malang', 'Jawa Timur', -7.9702, 112.6368, '(0341) 470805', '(0341) 470805', 19, true, false),
  ('ID-MLG-NIRMALA', 'RS Panti Nirmala Malang', 'RS Panti Nirmala', 'Jl. Kebalen Wetan No.2-8, Kota Malang', 'Malang', 'Jawa Timur', -7.9941, 112.6344, '(0341) 362459', '(0341) 362459', 22, true, true),
  ('ID-MLG-PERSADA', 'Persada Hospital Malang', 'Persada Hospital', 'Jl. Raden Panji Suroso, Araya, Blimbing, Kota Malang', 'Malang', 'Jawa Timur', -7.9349, 112.6502, '(0341) 2996333', '(0341) 2993999', 16, true, true),
  ('ID-SBY-SOETOMO', 'RSUD Dr. Soetomo Surabaya', 'RSUD Soetomo', 'Jl. Mayjen Prof. Dr. Moestopo No.6-8, Gubeng, Surabaya', 'Surabaya', 'Jawa Timur', -7.2680, 112.7590, '(031) 5501078', '119', 64, true, true),
  ('ID-SBY-RAMELAN', 'RSPAL Dr. Ramelan Surabaya', 'RSAL Ramelan', 'Jl. Gadung No.1, Wonokromo, Kota Surabaya', 'Surabaya', 'Jawa Timur', -7.3095, 112.7376, '(031) 8438153', '(031) 8438153', 31, true, true),
  ('ID-JKT-RSCM', 'RSUPN Dr. Cipto Mangunkusumo (RSCM)', 'RSCM Jakarta', 'Jl. Pangeran Diponegoro No.71, Senen, Jakarta Pusat', 'Jakarta Pusat', 'DKI Jakarta', -6.1970, 106.8479, '(021) 1500135', '119', 58, true, true),
  ('ID-JKT-RSPAD', 'RSPAD Gatot Soebroto Jakarta', 'RSPAD Jakarta', 'Jl. Abdul Rahman Saleh No.24, Senen, Jakarta Pusat', 'Jakarta Pusat', 'DKI Jakarta', -6.1764, 106.8376, '(021) 3441008', '(021) 3441008', 34, true, true),
  ('ID-JKT-PI', 'RS Pondok Indah Jakarta', 'RS Pondok Indah', 'Jl. Metro Pondok Indah Kav. UE, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', -6.2836, 106.7815, '(021) 7657525', '(021) 7657525', 18, true, true),
  ('ID-JKT-SILOAM', 'RS Siloam Semanggi Jakarta', 'RS Siloam', 'Jl. Garnisun Dalam No.2-3, Karet Semanggi, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', -6.2194, 106.8172, '(021) 29962888', '1500911', 22, true, true),
  ('ID-JKT-MEDISTRA', 'RS Medistra Jakarta', 'RS Medistra', 'Jl. Gatot Subroto Kav. 59, Kuningan Timur, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', -6.2400, 106.8336, '(021) 5210200', '(021) 5210200', 15, true, true),
  ('ID-BDG-RSHS', 'RSUP Dr. Hasan Sadikin Bandung', 'RSHS Bandung', 'Jl. Pasteur No.38, Sukajadi, Kota Bandung', 'Bandung', 'Jawa Barat', -6.8981, 107.5983, '(022) 2034953', '119', 41, true, true),
  ('ID-SMG-KARIADI', 'RSUP Dr. Kariadi Semarang', 'RS Kariadi', 'Jl. Dr. Sutomo No.16, Randusari, Kota Semarang', 'Semarang', 'Jawa Tengah', -6.9946, 110.4078, '(024) 8413476', '119', 39, true, true),
  ('ID-YGY-SARDJITO', 'RSUP Dr. Sardjito Yogyakarta', 'RS Sardjito', 'Jl. Kesehatan No.1, Sekip, Mlati, Sleman, DIY', 'Yogyakarta', 'DI Yogyakarta', -7.7686, 110.3734, '(0274) 587333', '119', 44, true, true),
  ('ID-DPS-NGOERAH', 'RSUP Prof. Dr. Ngoerah (Sanglah) Denpasar', 'RS Sanglah Bali', 'Jl. Diponegoro No.45, Dauh Puri Klod, Kota Denpasar', 'Denpasar', 'Bali', -8.6758, 115.2128, '(0361) 227911', '119', 36, true, true),
  ('ID-MDN-ADAMMALIK', 'RSUP Haji Adam Malik Medan', 'RS Adam Malik', 'Jl. Bunga Lau No.17, Medan Tuntungan, Kota Medan', 'Medan', 'Sumatera Utara', 3.5184, 98.6086, '(061) 8364581', '119', 37, true, true),
  ('ID-BNA-ZAINOEL', 'RSUD dr. Zainoel Abidin Banda Aceh', 'RSUDZA Aceh', 'Jl. Teuku Moh. Daud Beureueh No.108, Banda Aceh', 'Banda Aceh', 'Aceh', 5.5629, 95.3374, '(0651) 34565', '119', 29, true, true),
  ('ID-PDG-DJAMIL', 'RSUP Dr. M. Djamil Padang', 'RS M. Djamil', 'Jl. Perintis Kemerdekaan, Sawahan, Kota Padang', 'Padang', 'Sumatera Barat', -0.9435, 100.3669, '(0751) 32371', '119', 27, true, true),
  ('ID-PLG-HOESIN', 'RSUP Dr. Mohammad Hoesin Palembang', 'RSMH Palembang', 'Jl. Jend. Sudirman Km. 3,5, Sekip Jaya, Palembang', 'Palembang', 'Sumatera Selatan', -2.9660, 104.7501, '(0711) 354088', '119', 33, true, true),
  ('ID-BDJ-ULIN', 'RSUD Ulin Banjarmasin', 'RSUD Ulin', 'Jl. A. Yani Km. 2 No.43, Banjarmasin Tengah', 'Banjarmasin', 'Kalimantan Selatan', -3.3228, 114.6012, '(0511) 3252180', '119', 26, true, true),
  ('ID-SMD-AWS', 'RSUD Abdul Wahab Sjahranie Samarinda', 'RSUD AWS', 'Jl. Palang Merah Indonesia No.1, Samarinda Ulu', 'Samarinda', 'Kalimantan Timur', -0.4785, 117.1476, '(0541) 738118', '119', 30, true, true),
  ('ID-MKS-WAHIDIN', 'RSUP Dr. Wahidin Sudirohusodo Makassar', 'RS Wahidin', 'Jl. Perintis Kemerdekaan Km. 11, Tamalanrea, Makassar', 'Makassar', 'Sulawesi Selatan', -5.1348, 119.4941, '(0411) 584677', '119', 40, true, true),
  ('ID-MDC-KANDOU', 'RSUP Prof. Dr. R. D. Kandou Manado', 'RS Kandou', 'Jl. Raya Tanawangko No.56, Malalayang, Kota Manado', 'Manado', 'Sulawesi Utara', 1.4547, 124.8058, '(0431) 8383058', '119', 25, true, false),
  ('ID-DJJ-JAYAPURA', 'RSUD Dok II Jayapura', 'RSUD Jayapura', 'Jl. Kesehatan No.1, Dok II, Jayapura Utara, Papua', 'Jayapura', 'Papua', -2.5099, 140.6742, '(0967) 533616', '119', 21, true, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  short_name = EXCLUDED.short_name,
  address = EXCLUDED.address,
  city = EXCLUDED.city,
  province = EXCLUDED.province,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  phone = EXCLUDED.phone,
  emergency_phone = EXCLUDED.emergency_phone,
  available_beds = EXCLUDED.available_beds,
  has_icu = EXCLUDED.has_icu,
  has_trauma_center = EXCLUDED.has_trauma_center,
  updated_at = NOW();

-- 7. SEED DATA AMBULANS SIAGA (MALANG & NASIONAL)
INSERT INTO public.ambulances (
  id, plate_number, driver_name, status, latitude, longitude, hospital_id, hospital_name, phone_number
) VALUES
  ('AMB-MLG-01', 'N 1190 UMM', 'Ahmad Fauzi', 'AVAILABLE', -7.9265, 112.6012, 'ID-MLG-UMM', 'RS UMM', '(0341) 561629'),
  ('AMB-MLG-02', 'N 5678 RSS', 'Budi Santoso', 'AVAILABLE', -7.9685, 112.6310, 'ID-MLG-RSSA', 'RSSA Malang', '119'),
  ('AMB-MLG-03', 'N 9012 RSU', 'Siti Rahma', 'ON_MISSION', -7.9480, 112.6170, 'ID-MLG-RSUB', 'RS UB', '(0341) 403000'),
  ('AMB-JKT-01', 'B 1190 RSC', 'Eko Prasetyo', 'AVAILABLE', -6.1985, 106.8465, 'ID-JKT-RSCM', 'RSCM Jakarta', '119'),
  ('AMB-SBY-01', 'L 1190 STM', 'Dewi Anggraini', 'AVAILABLE', -7.2695, 112.7575, 'ID-SBY-SOETOMO', 'RSUD Soetomo', '119')
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  updated_at = NOW();

-- ============================================================
-- 8. TABEL BACKUP REKAM MEDIS & KONTAK DARURAT (DILINDUNGI RLS KETAT)
-- Hanya pemilik akun (auth.uid() = user_id) yang boleh membaca/mengubah!
-- ============================================================

CREATE TABLE IF NOT EXISTS public.medical_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nik TEXT DEFAULT '',
  full_name TEXT NOT NULL,
  birth_date TEXT DEFAULT '',
  blood_type TEXT NOT NULL DEFAULT 'O+',
  allergies TEXT[] NOT NULL DEFAULT '{}',
  chronic_diseases TEXT[] NOT NULL DEFAULT '{}',
  current_medications TEXT[] NOT NULL DEFAULT '{}',
  emergency_notes TEXT DEFAULT '',
  bpjs_number TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.emergency_contacts (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

ALTER TABLE public.medical_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own medical profile" ON public.medical_profiles;
CREATE POLICY "Users manage own medical profile"
  ON public.medical_profiles FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own emergency contacts" ON public.emergency_contacts;
CREATE POLICY "Users manage own emergency contacts"
  ON public.emergency_contacts FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

