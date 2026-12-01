const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

function readServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      if (parsed && parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: String(parsed.project_id),
          clientEmail: String(parsed.client_email),
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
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
    projectId: String(projectId).trim(),
    clientEmail: String(clientEmail).trim(),
    privateKey: String(privateKey).replace(/\\n/g, '\n'),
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
    throw new Error('Konfigurasi Firebase Admin belum lengkap di environment variables.');
  }

  return initializeApp({
    credential: cert(account),
  });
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
  try {
    const decoded = await getAdminAuth().verifyIdToken(match[1].trim());
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      name: decoded.name || '',
    };
  } catch {
    const err = new Error('Sesi login tidak valid atau sudah kedaluwarsa.');
    err.statusCode = 401;
    throw err;
  }
}

module.exports = {
  FieldValue,
  isFirebaseAdminConfigured,
  getDb,
  getAdminAuth,
  getAdminMessaging,
  verifyBearerUser,
};
