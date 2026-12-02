import { auth } from '../config/firebase';
import type { StatusTagihanDenda } from '../constants/types';

function normalizeBaseUrl(raw?: string): string {
  return String(raw || '').trim().replace(/\/+$/, '');
}

export function getPaymentApiUrl(): string {
  return normalizeBaseUrl(process.env.EXPO_PUBLIC_PAYMENT_API_URL);
}

export function isPaymentBackendConfigured(): boolean {
  const url = getPaymentApiUrl();
  return /^https?:\/\/.+/i.test(url) && !url.includes('your-vercel-project');
}

export interface HasilBuatTransaksi {
  ok: boolean;
  orderId?: string;
  snapToken?: string;
  redirectUrl?: string;
  status?: StatusTagihanDenda;
  alreadySettled?: boolean;
  reused?: boolean;
  error?: string;
}

export interface HasilStatusPembayaran {
  ok: boolean;
  tagihanId?: string;
  orderId?: string | null;
  status?: StatusTagihanDenda;
  metodePembayaran?: string | null;
  midtransStatus?: string | null;
  dibayarPada?: string | null;
  error?: string;
}

async function postAuthJson<T>(
  path: string,
  payload: Record<string, unknown>
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!isPaymentBackendConfigured()) {
    return {
      ok: false,
      error:
        'URL backend pembayaran belum diatur. Isi EXPO_PUBLIC_PAYMENT_API_URL di file .env dengan domain Vercel kamu.',
    };
  }

  const user = auth?.currentUser;
  if (!user) {
    return { ok: false, error: 'Kamu harus login terlebih dahulu untuk melakukan transaksi.' };
  }

  try {
    const idToken = await user.getIdToken(true);
    const res = await fetch(`${getPaymentApiUrl()}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || json.ok === false) {
      return {
        ok: false,
        error:
          typeof json.error === 'string' && json.error
            ? json.error
            : `Server pembayaran mengembalikan status ${res.status}.`,
      };
    }

    return { ok: true, data: json as T };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Gagal terhubung ke server pembayaran: ${err.message}`
          : 'Gagal terhubung ke server pembayaran.',
    };
  }
}

/** FR-17: Buat / lanjutkan transaksi Midtrans Snap melalui backend Vercel tanpa secret key di klien. */
export async function buatTransaksiMidtrans(
  tagihanId: string,
  opsi?: { forceNew?: boolean; finishUrl?: string }
): Promise<HasilBuatTransaksi> {
  const res = await postAuthJson<HasilBuatTransaksi>('/api/payment/create', {
    tagihanId,
    forceNew: Boolean(opsi?.forceNew),
    ...(opsi?.finishUrl ? { finishUrl: opsi.finishUrl } : {}),
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ...res.data, ok: true };
}

/** FR-18: Meminta backend memverifikasi status transaksi terbaru ke Midtrans Core API. */
export async function sinkronStatusPembayaran(
  tagihanId: string
): Promise<HasilStatusPembayaran> {
  const res = await postAuthJson<HasilStatusPembayaran>('/api/payment/status', {
    tagihanId,
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ...res.data, ok: true };
}

/** Memicu backend mengirim FCM push notification saat tagihan denda baru terbuat. */
export async function kirimNotifTagihanBaru(tagihanId: string): Promise<void> {
  if (!isPaymentBackendConfigured()) return;
  await postAuthJson('/api/payment/notify-fine', { tagihanId }).catch(() => {});
}
