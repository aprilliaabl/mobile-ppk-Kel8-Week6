const { applyCors, readJsonBody } = require('../../lib/cors');
const {
  getDb,
  isFirebaseAdminConfigured,
  verifyBearerUser,
} = require('../../lib/firebaseAdmin');
const { getMidtransStatus, isMidtransConfigured } = require('../../lib/midtrans');
const { syncPaymentState } = require('../../lib/syncPayment');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }

  if (!isFirebaseAdminConfigured() || !isMidtransConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Konfigurasi server pembayaran belum lengkap.',
    });
  }

  try {
    const user = await verifyBearerUser(req);
    const body = await readJsonBody(req);
    const tagihanId = String(body.tagihanId || '').trim();

    if (!tagihanId) {
      return res.status(400).json({ ok: false, error: 'tagihanId wajib diisi.' });
    }

    const db = getDb();
    const dendaSnap = await db.collection('denda').doc(tagihanId).get();
    if (!dendaSnap.exists) {
      return res.status(404).json({ ok: false, error: 'Tagihan denda tidak ditemukan.' });
    }

    const denda = dendaSnap.data();
    if (denda.praktikanId !== user.uid) {
      return res.status(403).json({ ok: false, error: 'Tagihan ini bukan milik akun Anda.' });
    }

    if (
      denda.status === 'LUNAS' ||
      denda.status === 'DIBEBASKAN' ||
      !denda.orderIdMidtrans
    ) {
      return res.status(200).json({
        ok: true,
        tagihanId,
        orderId: denda.orderIdMidtrans || null,
        status: denda.status,
        metodePembayaran: denda.metodePembayaran || null,
        midtransStatus: denda.midtransStatus || null,
        dibayarPada: denda.dibayarPada || null,
      });
    }

    const orderId = String(denda.orderIdMidtrans);
    const midtransRes = await getMidtransStatus(orderId);

    if (!midtransRes || !midtransRes.transaction_status) {
      return res.status(200).json({
        ok: true,
        tagihanId,
        orderId,
        status: denda.status,
        metodePembayaran: denda.metodePembayaran || null,
        midtransStatus: denda.midtransStatus || 'pending',
        dibayarPada: denda.dibayarPada || null,
      });
    }

    const synced = await syncPaymentState({
      tagihanId,
      orderId,
      dendaData: denda,
      midtransPayload: midtransRes,
    });

    return res.status(200).json({
      ok: true,
      tagihanId,
      orderId,
      status: synced.status,
      metodePembayaran: synced.metodePembayaran || null,
      midtransStatus: synced.midtransStatus || null,
      dibayarPada: synced.dibayarPada || null,
    });
  } catch (err) {
    const statusCode = err && err.statusCode ? err.statusCode : 500;
    return res.status(statusCode).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memeriksa status transaksi.',
    });
  }
};
