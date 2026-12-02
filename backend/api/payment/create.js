const { applyCors, readJsonBody } = require('../../lib/cors');
const { sendPushToUser } = require('../../lib/fcm');
const {
  FieldValue,
  getDb,
  isFirebaseAdminConfigured,
  verifyBearerUser,
} = require('../../lib/firebaseAdmin');
const {
  buildOrderId,
  createSnapTransaction,
  getMidtransStatus,
  isMidtransConfigured,
  mapMidtransStatus,
} = require('../../lib/midtrans');
const { syncPaymentState } = require('../../lib/syncPayment');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }

  if (!isFirebaseAdminConfigured() || !isMidtransConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Konfigurasi server pembayaran (Midtrans/Firebase Admin) belum lengkap.',
    });
  }

  try {
    const user = await verifyBearerUser(req);
    const body = await readJsonBody(req);
    const tagihanId = String(body.tagihanId || '').trim();
    const forceNew = Boolean(body.forceNew);

    if (!tagihanId) {
      return res.status(400).json({ ok: false, error: 'tagihanId wajib diisi.' });
    }

    const db = getDb();
    const dendaRef = db.collection('denda').doc(tagihanId);
    const dendaSnap = await dendaRef.get();
    if (!dendaSnap.exists) {
      return res.status(404).json({ ok: false, error: 'Tagihan denda tidak ditemukan.' });
    }

    const denda = dendaSnap.data();
    if (denda.praktikanId !== user.uid) {
      return res.status(403).json({ ok: false, error: 'Tagihan ini bukan milik akun Anda.' });
    }
    if (denda.status === 'LUNAS') {
      return res.status(409).json({ ok: false, error: 'Tagihan denda ini sudah lunas.' });
    }
    if (denda.status === 'DIBEBASKAN') {
      return res.status(409).json({ ok: false, error: 'Tagihan denda ini sudah dibebaskan oleh izin.' });
    }

    const nominal = Math.round(Number(denda.nominal));
    if (!Number.isFinite(nominal) || nominal <= 0) {
      return res.status(400).json({ ok: false, error: 'Nominal denda tidak valid.' });
    }

    // Jika sudah ada transaksi PENDING, cek status ke Midtrans terlebih dahulu agar tidak membuat transaksi ganda.
    if (
      !forceNew &&
      denda.status === 'PENDING' &&
      denda.orderIdMidtrans &&
      denda.snapToken &&
      denda.snapRedirectUrl
    ) {
      const existingOrderId = String(denda.orderIdMidtrans);
      const midtransRes = await getMidtransStatus(existingOrderId).catch(() => null);
      if (midtransRes && midtransRes.transaction_status) {
        const mapped = mapMidtransStatus(midtransRes.transaction_status, midtransRes.fraud_status);
        if (mapped === 'LUNAS') {
          const synced = await syncPaymentState({
            tagihanId,
            orderId: existingOrderId,
            dendaData: denda,
            midtransPayload: midtransRes,
          });
          return res.status(200).json({
            ok: true,
            alreadySettled: true,
            orderId: existingOrderId,
            status: synced.status,
          });
        }
        if (mapped === 'PENDING') {
          return res.status(200).json({
            ok: true,
            reused: true,
            orderId: existingOrderId,
            snapToken: denda.snapToken,
            redirectUrl: denda.snapRedirectUrl,
            status: 'PENDING',
          });
        }
      } else if (midtransRes && String(midtransRes.status_code) === '404') {
        // Snap dibuat tetapi praktikan belum memilih kanal pembayaran di halaman Snap.
        return res.status(200).json({
          ok: true,
          reused: true,
          orderId: existingOrderId,
          snapToken: denda.snapToken,
          redirectUrl: denda.snapRedirectUrl,
          status: 'PENDING',
        });
      }
    }

    const orderId = buildOrderId(tagihanId);
    const snap = await createSnapTransaction({
      orderId,
      grossAmount: nominal,
      itemId: tagihanId,
      itemName: `Denda ${denda.namaSesi || 'Praktikum'} (${denda.kelas || '-'})`,
      customerName: denda.namaPraktikan || user.name || 'Praktikan',
      customerEmail: user.email,
      finishUrl: typeof body.finishUrl === 'string' ? body.finishUrl : undefined,
    });

    const nowIso = new Date().toISOString();
    const riwayatRef = db.collection('riwayatPembayaran').doc(orderId);

    await Promise.all([
      dendaRef.update({
        status: 'PENDING',
        orderIdMidtrans: orderId,
        snapToken: snap.token,
        snapRedirectUrl: snap.redirect_url,
        midtransStatus: 'pending',
        updatedAtIso: nowIso,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      riwayatRef.set({
        id: orderId,
        orderIdMidtrans: orderId,
        tagihanId,
        praktikanId: denda.praktikanId,
        namaPraktikan: denda.namaPraktikan || user.name || 'Praktikan',
        sesiId: denda.sesiId,
        namaSesi: denda.namaSesi,
        kelas: denda.kelas || '',
        nominal,
        tanggalTagihan: denda.tanggalTagihan || '',
        waktuTransaksiIso: nowIso,
        status: 'PENDING',
        snapRedirectUrl: snap.redirect_url,
        midtransStatus: 'pending',
        updatedAtIso: nowIso,
        createdAt: FieldValue.serverTimestamp(),
      }),
    ]);

    await sendPushToUser(denda.praktikanId, {
      title: 'Menunggu pembayaran denda',
      body: `Selesaikan pembayaran denda ${denda.namaSesi} (Rp ${nominal.toLocaleString('id-ID')}) di halaman Midtrans.`,
      data: { tipe: 'pembayaran_pending', tagihanId, orderId },
    });

    return res.status(200).json({
      ok: true,
      orderId,
      snapToken: snap.token,
      redirectUrl: snap.redirect_url,
      status: 'PENDING',
    });
  } catch (err) {
    const statusCode = err && err.statusCode ? err.statusCode : 500;
    return res.status(statusCode).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal membuat transaksi pembayaran.',
    });
  }
};
