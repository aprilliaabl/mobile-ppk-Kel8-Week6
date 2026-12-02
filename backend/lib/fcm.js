const { getAdminMessaging, getDb } = require('./firebaseAdmin');

const CHANNEL_ID = 'default';

/** Kirim push notification FCM ke semua token perangkat aktif milik user. */
async function sendPushToUser(uid, { title, body, data = {} }) {
  if (!uid) return { sent: 0 };

  try {
    const db = getDb();
    const tokenSnap = await db.collection('users').doc(uid).collection('fcmTokens').get();
    if (tokenSnap.empty) return { sent: 0 };

    const tokens = tokenSnap.docs.map((d) => d.id).filter(Boolean);
    if (tokens.length === 0) return { sent: 0 };

    const stringData = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v ?? '')])
    );

    const messaging = getAdminMessaging();
    let sent = 0;

    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      const res = await messaging.sendEachForMulticast({
        tokens: chunk,
        notification: { title, body },
        data: stringData,
        android: {
          priority: 'high',
          notification: { channelId: CHANNEL_ID },
        },
      });
      sent += res.successCount;

      await Promise.all(
        res.responses.map(async (item, idx) => {
          const code = item.error && item.error.code;
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
          ) {
            await db
              .collection('users')
              .doc(uid)
              .collection('fcmTokens')
              .doc(chunk[idx])
              .delete()
              .catch(() => {});
          }
        })
      );
    }

    return { sent };
  } catch (err) {
    console.warn('[FCM] Gagal mengirim push notification pembayaran:', err.message);
    return { sent: 0 };
  }
}

module.exports = { sendPushToUser };
