const crypto = require('node:crypto');

function isProductionMode() {
  return String(process.env.MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() === 'true';
}

function getServerKey() {
  return String(process.env.MIDTRANS_SERVER_KEY || '').trim();
}

function isMidtransConfigured() {
  return getServerKey().length > 0;
}

function getMidtransEndpoints() {
  if (isProductionMode()) {
    return {
      snapUrl: 'https://app.midtrans.com/snap/v1/transactions',
      coreApiBaseUrl: 'https://api.midtrans.com/v2',
    };
  }
  return {
    snapUrl: 'https://app.sandbox.midtrans.com/snap/v1/transactions',
    coreApiBaseUrl: 'https://api.sandbox.midtrans.com/v2',
  };
}

function getAuthHeader() {
  const key = getServerKey();
  if (!key) {
    throw new Error('MIDTRANS_SERVER_KEY belum diatur di server.');
  }
  return `Basic ${Buffer.from(`${key}:`).toString('base64')}`;
}

/** Buat Order ID Midtrans deterministik+unik dengan panjang maksimal 50 karakter. */
function buildOrderId(tagihanId) {
  const shortHash = crypto
    .createHash('sha256')
    .update(String(tagihanId || 'denda'))
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
  const epochSec = Math.floor(Date.now() / 1000);
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PRK-${shortHash}-${epochSec}-${rand}`;
}

function sanitizeItemName(nama) {
  const text = String(nama || 'Denda Praktikum').replace(/\s+/g, ' ').trim();
  return text.length > 50 ? `${text.slice(0, 47)}...` : text;
}

async function createSnapTransaction({
  orderId,
  grossAmount,
  itemId,
  itemName,
  customerName,
  customerEmail,
  finishUrl,
}) {
  const { snapUrl } = getMidtransEndpoints();
  const amount = Math.round(Number(grossAmount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Nominal denda tidak valid untuk transaksi Midtrans.');
  }

  const returnUrl =
    finishUrl ||
    process.env.APP_RETURN_URL ||
    'https://prakto-payment-finish.invalid/done';

  const payload = {
    transaction_details: {
      order_id: orderId,
      gross_amount: amount,
    },
    item_details: [
      {
        id: String(itemId || orderId).slice(0, 50),
        price: amount,
        quantity: 1,
        name: sanitizeItemName(itemName),
      },
    ],
    customer_details: {
      first_name: String(customerName || 'Praktikan').slice(0, 50),
      ...(customerEmail ? { email: String(customerEmail).slice(0, 100) } : {}),
    },
    callbacks: {
      finish: returnUrl,
      error: `${returnUrl}?status=error`,
      pending: `${returnUrl}?status=pending`,
    },
  };

  const response = await fetch(snapUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.token || !data.redirect_url) {
    const detail = Array.isArray(data.error_messages)
      ? data.error_messages.join(', ')
      : data.status_message || `HTTP ${response.status}`;
    throw new Error(`Midtrans Snap gagal membuat transaksi: ${detail}`);
  }

  return {
    token: String(data.token),
    redirect_url: String(data.redirect_url),
  };
}

async function getMidtransStatus(orderId) {
  const { coreApiBaseUrl } = getMidtransEndpoints();
  const response = await fetch(`${coreApiBaseUrl}/${encodeURIComponent(orderId)}/status`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: getAuthHeader(),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 404) {
    throw new Error(data.status_message || `Gagal cek status Midtrans (HTTP ${response.status}).`);
  }
  return data;
}

/** Validasi signature_key SHA-512 memakai Signature Secret Key maupun Server Key. */
function verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey }) {
  if (!orderId || !statusCode || grossAmount === undefined || grossAmount === null || !signatureKey) {
    return false;
  }

  const incoming = String(signatureKey).trim().toLowerCase();
  if (!/^[a-f0-9]{128}$/.test(incoming)) {
    return false;
  }

  const candidates = Array.from(
    new Set(
      [process.env.MIDTRANS_SIGNATURE_KEY, process.env.MIDTRANS_SERVER_KEY]
        .map((k) => String(k || '').trim())
        .filter(Boolean)
    )
  );
  if (candidates.length === 0) return false;

  const incomingBuf = Buffer.from(incoming, 'utf8');
  for (const secret of candidates) {
    const raw = `${orderId}${statusCode}${grossAmount}${secret}`;
    const expected = crypto.createHash('sha512').update(raw).digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (
      expectedBuf.length === incomingBuf.length &&
      crypto.timingSafeEqual(expectedBuf, incomingBuf)
    ) {
      return true;
    }
  }
  return false;
}

function mapMidtransStatus(transactionStatus, fraudStatus) {
  const tx = String(transactionStatus || '').toLowerCase();
  const fraud = String(fraudStatus || '').toLowerCase();

  if (tx === 'settlement') return 'LUNAS';
  if (tx === 'capture') return fraud === 'challenge' ? 'PENDING' : 'LUNAS';
  if (tx === 'pending') return 'PENDING';
  if (tx === 'deny' || tx === 'cancel' || tx === 'expire' || tx === 'failure') {
    return 'FAILED';
  }
  return 'PENDING';
}

module.exports = {
  isProductionMode,
  isMidtransConfigured,
  getMidtransEndpoints,
  buildOrderId,
  createSnapTransaction,
  getMidtransStatus,
  verifyMidtransSignature,
  mapMidtransStatus,
};
