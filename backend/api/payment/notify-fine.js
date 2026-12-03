const { applyCors, readJsonBody } = require('../../lib/cors');
const { sendPushToUser } = require('../../lib/fcm');
const {
  FieldValue,
  getDb,
  isFirebaseAdminConfigured,
  verifyBearerUser,
} = require('../../lib/firebaseAdmin');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }

  if (!isFirebaseAdminConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Firebase Admin belum dikonfigurasi.',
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
    const dendaRef = db.collection('denda').doc(tagihanId);
    const dendaSnap = await dendaRef.get();
    if (!dendaSnap.exists) {
      return res.status(404).json({ ok: false, error: 'Tagihan tidak ditemukan.' });
    }

    const denda = dendaSnap.data();
    if (denda.praktikanId !== user.uid) {
      return res.status(403).json({ ok: false, error: 'Tagihan ini bukan milik akun Anda.' });
    }
    if (denda.notifiedCreatedAt || denda.status !== 'BELUM_DIBAYAR') {
      return res.status(200).json({ ok: true, skipped: true });
    }

    const nominal = Math.round(Number(denda.nominal || 0));
    const pushRes = await sendPushToUser(user.uid, {
      title: 'Tagihan denda baru dibuat',
      body: `Kamu terlambat ${denda.menitKeterlambatan} menit pada ${denda.namaSesi}. Tagihan Rp ${nominal.toLocaleString('id-ID')} siap dibayar.`,
      data: { tipe: 'tagihan_baru', tagihanId },
    });

    await dendaRef.update({
      notifiedCreatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({ ok: true, sent: pushRes.sent });
  } catch (err) {
    const statusCode = err && err.statusCode ? err.statusCode : 500;
    return res.status(statusCode).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengirim notifikasi tagihan.',
    });
  }
};
