const { applyCors } = require('../lib/cors');
const { isFirebaseAdminConfigured } = require('../lib/firebaseAdmin');
const { isMidtransConfigured, isProductionMode } = require('../lib/midtrans');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }

  return res.status(200).json({
    ok: true,
    service: 'prakto-payment-backend',
    sandbox: !isProductionMode(),
    midtransConfigured: isMidtransConfigured(),
    firebaseConfigured: isFirebaseAdminConfigured(),
    signatureSecretConfigured: Boolean(String(process.env.MIDTRANS_SIGNATURE_KEY || '').trim()),
  });
};
