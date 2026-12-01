# Prakto Payment Backend (Vercel Serverless)

Backend API untuk **SRS 6 (`FR-17`, `FR-18`)**:
- `GET /api/health` — Cek kesiapan environment backend
- `POST /api/payment/create` — Membuat transaksi Midtrans Snap Sandbox (dengan verifikasi Firebase ID Token & nominal dari Firestore)
- `POST /api/payment/webhook` — Menerima HTTP Notification dari Midtrans, memvalidasi `signature_key` SHA-512, memperbarui `denda` & `riwayatPembayaran`, dan mengirim push notification FCM
- `POST /api/payment/status` — Sinkronisasi status transaksi langsung ke Midtrans Core API dari server
- `POST /api/payment/notify-fine` — Mengirim notifikasi FCM saat tagihan denda baru dibuat

## Langkah Deploy ke Vercel

1. Push repo ke GitHub (pastikan file `.env` & file `.json` Service Account **tidak** di-commit).
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repo `mobile-ppk-Kel8-Week6`.
3. Pada **Root Directory**, ubah menjadi `backend`.
4. Tambahkan **Environment Variables** di Vercel:
   - `MIDTRANS_SERVER_KEY`: *API Key* hasil *Generate Server Key* di Midtrans Sandbox
   - `MIDTRANS_SIGNATURE_KEY`: *Signature Secret Key* dari Midtrans Access Keys
   - `MIDTRANS_IS_PRODUCTION`: `false`
   - `FIREBASE_PROJECT_ID`: nilai `project_id` dari file JSON Service Account
   - `FIREBASE_CLIENT_EMAIL`: nilai `client_email` dari file JSON Service Account
   - `FIREBASE_PRIVATE_KEY`: nilai `private_key` dari file JSON Service Account
5. Klik **Deploy** dan salin domain Vercel (contoh: `https://prakto-pay.vercel.app`).
6. Di **Midtrans Sandbox Dashboard → Settings → Configuration**, isi **Payment Notification URL** dengan:
   `https://<domain-vercel-kamu>/api/payment/webhook`
7. Di file `.env` root aplikasi Expo, tambahkan:
   `EXPO_PUBLIC_PAYMENT_API_URL=https://<domain-vercel-kamu>`
