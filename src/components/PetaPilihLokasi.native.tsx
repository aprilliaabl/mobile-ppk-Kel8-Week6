import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  buatHtmlPetaPilihLokasi,
  MAP_WEBVIEW_BASE_URL,
  MAP_WEBVIEW_USER_AGENT,
} from '../constants/leafletMapHtml';
import { W } from '../constants/warna';
import { Ikon } from './Ikon';

export interface PetaPilihLokasiProps {
  latitude: number;
  longitude: number;
  radius?: number;
  label?: string;
  onPick: (lat: number, lng: number) => void;
}

/**
 * Peta pemilih koordinat laboratorium untuk Aslab (Android/iOS WebView — EAS Build ready).
 * Ketuk peta atau geser pin biru untuk mengisi latitude & longitude secara otomatis.
 */
export function PetaPilihLokasi({
  latitude,
  longitude,
  radius = 25,
  label = 'Titik Lab',
  onPick,
}: PetaPilihLokasiProps) {
  const webRef = useRef<WebView | null>(null);
  const [initialParams] = useState(() => ({
    lat: latitude,
    lng: longitude,
    radius,
    label,
  }));
  const [ready, setReady] = useState(false);
  const [gagal, setGagal] = useState(false);
  const [loadingGps, setLoadingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);

  const html = useMemo(
    () =>
      buatHtmlPetaPilihLokasi({
        initialLat: initialParams.lat,
        initialLng: initialParams.lng,
        initialRadius: initialParams.radius,
        label: initialParams.label,
      }),
    [initialParams]
  );

  const jalankanJs = useCallback((js: string) => {
    webRef.current?.injectJavaScript(`${js}; true;`);
  }, []);

  useEffect(() => {
    if (!ready) return;
    jalankanJs(
      `window.setTitikPilihan && window.setTitikPilihan(${latitude}, ${longitude}, ${radius}, ${JSON.stringify(label || 'Titik Lab')}, false)`
    );
  }, [ready, latitude, longitude, radius, label, jalankanJs]);

  const ambilLokasiSaya = async () => {
    if (loadingGps) return;
    setLoadingGps(true);
    setGpsNotice(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsNotice('Izin lokasi ditolak. Aktifkan izin lokasi atau ketuk peta secara manual.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const { latitude: uLat, longitude: uLng } = pos.coords;
      setUserLoc({ lat: uLat, lng: uLng });
      jalankanJs(`window.setPosisiUser && window.setPosisiUser(${uLat}, ${uLng})`);
      jalankanJs(
        `window.setTitikPilihan && window.setTitikPilihan(${uLat}, ${uLng}, ${radius}, ${JSON.stringify(label || 'Titik Lab')}, true)`
      );
      onPick(uLat, uLng);
    } catch {
      setGpsNotice('Gagal mengambil GPS. Pastikan layanan lokasi aktif atau ketuk peta langsung.');
    } finally {
      setLoadingGps(false);
    }
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as {
        type?: string;
        status?: string;
        lat?: number;
        lng?: number;
      };
      if (msg.type === 'ready') {
        setReady(true);
      } else if (msg.type === 'status') {
        setGagal(msg.status === 'gagal');
      } else if (
        msg.type === 'pickCoord' &&
        typeof msg.lat === 'number' &&
        typeof msg.lng === 'number'
      ) {
        onPick(msg.lat, msg.lng);
      }
    } catch {
      if (e.nativeEvent.data === 'gagal') setGagal(true);
      else if (e.nativeEvent.data === 'ok') setGagal(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Pilih Titik di Peta</Text>
          <Text style={styles.subtitle}>Ketuk peta atau geser pin biru untuk ubah koordinat</Text>
        </View>
        <Pressable
          onPress={() => void ambilLokasiSaya()}
          disabled={loadingGps}
          accessibilityRole="button"
          style={({ pressed }) => [styles.gpsBtn, pressed && { opacity: 0.8 }]}
        >
          <Ikon nama="kompas" size={14} color={W.red} />
          <Text style={styles.gpsBtnText}>{loadingGps ? 'Mengambil GPS...' : 'Lokasi Saya'}</Text>
        </Pressable>
      </View>

      {!!gpsNotice && <Text style={styles.notice}>{gpsNotice}</Text>}

      <View style={styles.mapBox}>
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html, baseUrl: MAP_WEBVIEW_BASE_URL }}
          userAgent={MAP_WEBVIEW_USER_AGENT}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
          mixedContentMode="compatibility"
          setSupportMultipleWindows={false}
          nestedScrollEnabled
          onLoadEnd={() => setReady(true)}
          onError={() => setGagal(true)}
          onMessage={onMessage}
        />

        {gagal && (
          <View style={styles.overlay} pointerEvents="none">
            <Text style={styles.overlayText}>
              Peta OpenStreetMap gagal dimuat. Periksa koneksi internet atau isi koordinat manual di bawah.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: W.blue }]} />
          <Text style={styles.legendText}>Pin Lab (ketuk peta atau geser pin)</Text>
        </View>
        {userLoc && (
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: W.red }]} />
            <Text style={styles.legendText}>Posisi Kamu</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 13, fontWeight: '700', color: W.text },
  subtitle: { fontSize: 11, color: W.sub, marginTop: 1 },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: W.cardAlt,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: W.line,
  },
  gpsBtnText: { fontSize: 11, fontWeight: '700', color: W.text },
  notice: { fontSize: 11, color: W.amber, fontWeight: '600' },
  mapBox: {
    height: 230,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: W.line,
    backgroundColor: '#0F172A',
  },
  webview: { flex: 1, backgroundColor: '#0F172A' },
  overlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 10,
    backgroundColor: 'rgba(18, 19, 22, 0.92)',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: W.amber,
  },
  overlayText: { color: W.amber, fontSize: 11, fontWeight: '600', lineHeight: 16 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: W.sub },
});
