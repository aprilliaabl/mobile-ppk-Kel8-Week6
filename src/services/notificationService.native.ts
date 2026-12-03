
import { PermissionsAndroid, Platform } from 'react-native';

import { getApp, getApps } from '@react-native-firebase/app';
import {
  deleteToken,
  getMessaging,
  getToken,
  onMessage,
  onTokenRefresh,
  requestPermission,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';

import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import * as Notifications from 'expo-notifications';

import { COLLECTIONS, db } from '../config/firebase';

// Menampilkan notifikasi ketika aplikasi sedang terbuka.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Memastikan Firebase native sudah tersedia.
 */
function isNativeFirebaseReady(): boolean {
  if (Platform.OS === 'web') return false;

  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

/**
 * Mengambil Firebase Messaging saat dibutuhkan.
 */
function getMsg() {
  return getMessaging(getApp());
}

/**
 * Menampilkan notifikasi lokal ketika pesan FCM
 * diterima saat aplikasi sedang terbuka.
 */
async function showLocalNotification(message: RemoteMessage) {
  const title =
    message.notification?.title ??
    (typeof message.data?.title === 'string'
      ? message.data.title
      : 'Notifikasi PPK');

  const body =
    message.notification?.body ??
    (typeof message.data?.body === 'string'
      ? message.data.body
      : 'Ada informasi terbaru untuk Anda.');

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: message.data ?? {},
    },
    trigger: null,
  });
}

/**
 * Menampilkan notifikasi lokal untuk event SRS 6
 * (tagihan denda baru & status pembayaran).
 */
export async function tampilkanNotifikasiLokal(params: {
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        data: params.data ?? {},
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('[Notifikasi] Gagal menampilkan notifikasi lokal:', err);
  }
}

/**
 * Meminta izin notifikasi sesuai platform.
 */
async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    if (Number(Platform.Version) >= 33) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );

      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    return true;
  }

  if (Platform.OS === 'ios') {
    const status = await requestPermission(getMsg());

    // 1 = AUTHORIZED, 2 = PROVISIONAL
    return status === 1 || status === 2;
  }

  return false;
}

/**
 * Menyimpan token FCM ke users/{uid}/fcmTokens/{token}.
 */
async function saveToken(uid: string, token: string) {
  if (!db) {
    throw new Error('Firestore belum terinisialisasi.');
  }

  const tokenRef = doc(
    db,
    COLLECTIONS.USERS,
    uid,
    'fcmTokens',
    token,
  );

  await setDoc(tokenRef, {
    token,
    platform: Platform.OS,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Meminta izin, mengambil token, menyimpan token,
 * dan mendengarkan perubahan token.
 */
export async function registerFCMToken(uid: string): Promise<{
  permissionGranted: boolean;
  unsubscribeToken: () => void;
}> {
  // FCM native tidak dijalankan di web.
  if (!isNativeFirebaseReady()) {
    console.warn(
      '[FCM] Firebase native belum siap atau platform tidak didukung.',
    );

    return {
      permissionGranted: false,
      unsubscribeToken: () => {},
    };
  }

  const messaging = getMsg();
  const permissionGranted = await requestNotificationPermission();

  if (!permissionGranted) {
    console.warn('[FCM] Izin notifikasi tidak diberikan.');

    return {
      permissionGranted: false,
      unsubscribeToken: () => {},
    };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notifikasi PPK',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const token = await getToken(messaging);
  await saveToken(uid, token);

  console.log('[FCM] Token berhasil didaftarkan.');

  const unsubscribeToken = onTokenRefresh(
    messaging,
    async (newToken) => {
      try {
        await saveToken(uid, newToken);
        console.log('[FCM] Token berhasil diperbarui.');
      } catch (error) {
        console.error('[FCM] Gagal menyimpan token baru:', error);
      }
    },
  );

  return {
    permissionGranted: true,
    unsubscribeToken,
  };
}

/**
 * Menghapus token perangkat ini saat pengguna logout.
 */
export async function hapusTokenFCM(uid: string): Promise<void> {
  if (!isNativeFirebaseReady() || !db) return;

  const messaging = getMsg();
  const token = await getToken(messaging);

  await deleteDoc(
    doc(db, COLLECTIONS.USERS, uid, 'fcmTokens', token),
  );

  await deleteToken(messaging);
}

/**
 * Memeriksa status izin notifikasi perangkat.
 */
export async function izinNotifikasiAktif(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  try {
    const status = await Notifications.getPermissionsAsync();
    return status.granted;
  } catch {
    return false;
  }
}

/**
 * Listener pesan ketika aplikasi sedang foreground.
 */
export function listenForegroundMessages(): () => void {
  if (!isNativeFirebaseReady()) {
    return () => {};
  }

  try {
    return onMessage(getMsg(), async (message) => {
      console.log(
        '[FCM] Pesan foreground diterima:',
        message.messageId,
      );

      await showLocalNotification(message);
    });
  } catch (error) {
    console.warn(
      '[FCM] Gagal memasang listener foreground:',
      error,
    );

    return () => {};
  }
}

/**
 * Listener pesan ketika aplikasi berada di background
 * atau dihentikan oleh pengguna (bukan force-stop).
 */
if (isNativeFirebaseReady()) {
  try {
    setBackgroundMessageHandler(getMsg(), async (message) => {
      console.log(
        '[FCM] Pesan background diterima:',
        message.messageId,
      );
    });
  } catch (error) {
    console.warn(
      '[FCM] Gagal memasang background handler:',
      error,
    );
  }
}