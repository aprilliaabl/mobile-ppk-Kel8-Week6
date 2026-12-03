const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

function stripQuotes(val) {
  const s = String(val || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function normalizePrivateKey(raw) {
  return stripQuotes(raw).replace(/\\n/g, '\n');
}

function readServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(stripQuotes(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
      if (parsed && parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: stripQuotes(parsed.project_id),
          clientEmail: stripQuotes(parsed.client_email),
          privateKey: normalizePrivateKey(parsed.private_key),
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return {
    projectId: stripQuotes(projectId),
    clientEmail: stripQuotes(clientEmail),
    privateKey: normalizePrivateKey(privateKey),
  };
}

function isFirebaseAdminConfigured() {
  return readServiceAccount() !== null;
}

function ensureAdminApp() {
  const existing = getApps();
  if (existing.length > 0) return existing[0];

  const account = readServiceAccount();
  if (!account) {
    throw new Error('Konfigurasi Firebase Admin belum lengkap atau format JSON tidak valid.');
  }

  return initializeApp({
    credential: cert(account),
  });
}

function testFirebaseAdminInit() {
  try {
    const account = readServiceAccount();
    if (!account) {
      return {
        ok: false,
        error: 'Kredensial Firebase Admin belum terbaca (periksa JSON atau project/email/private_key).',
      };
    }
    ensureAdminApp();
    return { ok: true, projectId: account.projectId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal inisialisasi Firebase Admin.',
    };
  }
}

function getDb() {
  return getFirestore(ensureAdminApp());
}

function getAdminAuth() {
  return getAuth(ensureAdminApp());
}

function getAdminMessaging() {
  return getMessaging(ensureAdminApp());
}

/** Validasi Authorization: Bearer <Firebase ID Token> dari aplikasi React Native. */
async function verifyBearerUser(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  const match = String(header).match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    const err = new Error('Token autentikasi tidak ditemukan.');
    err.statusCode = 401;
    throw err;
  }

  // Inisialisasi admin di luar try/catch verifikasi token agar error private key tidak tertukar menjadi 401.
  const adminAuth = getAdminAuth();

  try {
    const decoded = await adminAuth.verifyIdToken(match[1].trim());
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      name: decoded.name || '',
    };
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    const detail = err instanceof Error ? err.message : '';
    console.warn('[Auth] verifyIdToken gagal:', code || detail);
    const authErr = new Error(
      `Sesi login tidak valid atau sudah kedaluwarsa.${code ? ` (${code})` : ''}`
    );
    authErr.statusCode = 401;
    throw authErr;
  }
}

module.exports = {
  FieldValue,
  isFirebaseAdminConfigured,
  testFirebaseAdminInit,
  getDb,
  getAdminAuth,
  getAdminMessaging,
  verifyBearerUser,
};
