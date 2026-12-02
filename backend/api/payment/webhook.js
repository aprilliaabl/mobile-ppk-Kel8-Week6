const { applyCors, readJsonBody } = require('../../lib/cors');
const { getDb, isFirebaseAdminConfigured } = require('../../lib/firebaseAdmin');
const { isMidtransConfigured, verifyMidtransSignature } = require('../../lib/midtrans');
const { syncPaymentState } = require('../../lib/syncPayment');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }

  if (!isFirebaseAdminConfigured() || !isMidtransConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Konfigurasi server webhook belum lengkap.',
    });
  }

  try {
    const body = await readJsonBody(req);
    const orderId = String(body.order_id || '').trim();
    const statusCode = String(body.status_code || '').trim();
    const grossAmountRaw = body.gross_amount;
    const signatureKey = String(body.signature_key || '').trim();

    if (!orderId || !statusCode || grossAmountRaw === undefined || !signatureKey) {
      return res.status(400).json({ ok: false, error: 'Payload webhook Midtrans tidak lengkap.' });
    }

    const validSignature = verifyMidtransSignature({
      orderId,
      statusCode,
      grossAmount: String(grossAmountRaw),
      signatureKey,
    });
    if (!validSignature) {
      return res.status(403).json({ ok: false, error: 'Signature webhook Midtrans tidak valid.' });
    }

    const isTestNotif =
      orderId.startsWith('payment_notif_test') ||
      String(body.transaction_type || '').toLowerCase() === 'payment_notif_test';
    if (isTestNotif) {
      return res.status(200).json({
        ok: true,
        test: true,
        orderId,
        message: 'Midtrans test notification diterima.',
      });
    }

    const db = getDb();
    let tagihanId = '';
    let dendaData = null;

    const riwayatSnap = await db.collection('riwayatPembayaran').doc(orderId).get();
    if (riwayatSnap.exists && riwayatSnap.data()?.tagihanId) {
      tagihanId = String(riwayatSnap.data().tagihanId);
      const dendaSnap = await db.collection('denda').doc(tagihanId).get();
      if (dendaSnap.exists) {
        dendaData = dendaSnap.data();
      }
    }

    if (!dendaData) {
      const q = await db
        .collection('denda')
        .where('orderIdMidtrans', '==', orderId)
        .limit(1)
        .get();
      if (!q.empty) {
        tagihanId = q.docs[0].id;
        dendaData = q.docs[0].data();
      }
    }

    if (!dendaData || !tagihanId) {
      return res.status(200).json({
        ok: true,
        ignored: true,
        orderId,
        message: 'Order tidak ditemukan di database, diabaikan.',
      });
    }

    const amountPayload = Math.round(Number(grossAmountRaw));
    const amountDenda = Math.round(Number(dendaData.nominal || 0));
    if (!Number.isFinite(amountPayload) || amountPayload !== amountDenda) {
      return res.status(400).json({ ok: false, error: 'Nominal webhook tidak cocok dengan tagihan.' });
    }

    const synced = await syncPaymentState({
      tagihanId,
      orderId,
      dendaData,
      midtransPayload: body,
    });

    return res.status(200).json({
      ok: true,
      orderId,
      tagihanId,
      status: synced.status,
    });
  } catch (err) {
    console.error('[Webhook Midtrans] Error:', err);
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memproses webhook Midtrans.',
    });
  }
};
