# Deploy ke Vercel + Supabase

## 0. Di komputer (sekali)
Tutup aplikasi, lalu klik dua kali `Update_Aplikasi.bat`.
Mode lokal tetap memakai `data/` dan `uploads/` seperti sebelumnya.

## 1. Buat project Supabase
supabase.com > New project (region Singapore). Simpan password database.

## 2. Isi konfigurasi
Salin `supabase/env-contoh.txt` ke folder utama, beri nama `.env.supabase`, lalu isi:
- `DATABASE_URL`: tombol **Connect** > **Transaction pooler** (port 6543)
- `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`: Project Settings > API
- `APP_PASSWORD`: kata sandi untuk masuk aplikasi

Jangan pernah commit atau bagikan file ini.

## 3. Pindahkan data (sekali)
Di terminal folder aplikasi:

    npm run migrate:supabase

Semua baris harus `OK`. Data lokal tidak diubah. Bila Supabase sudah berisi
penilaian, skrip berhenti supaya tidak menimpa.
Ukuran file maksimum mengikuti pengaturan Storage project Supabase.

## 4. Deploy
1. Commit dan push ke GitHub (pastikan repo **private**).
2. vercel.com > Add New > Project > pilih repo.
3. Environment Variables: isi semua baris dari `.env.supabase`.
4. Deploy. Region fungsi: pilih Singapore (Settings > Functions).

## 5. Cek setelah online
- Muncul permintaan login (user `admin`).
- Dashboard menampilkan penilaian lama dan dokumennya bisa dibuka.
- Coba upload satu file, jalankan analisis, dan tarik dari Google Drive.

Catatan: setelah online, data di Vercel dan di komputer **tidak saling sinkron**.
Pakai salah satu sebagai data utama.
