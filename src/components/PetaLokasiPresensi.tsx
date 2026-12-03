import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  buatHtmlPetaLokasiPresensi,
  MAP_WEBVIEW_BASE_URL,
  MAP_WEBVIEW_USER_AGENT,
} from '../constants/leafletMapHtml';
import type { Laboratorium } from '../constants/types';
import type { KoordinatPerangkat } from '../constants/validasiPresensi';
import { W } from '../constants/warna';
import { Ikon } from './Ikon';

export interface PetaLokasiPresensiProps {
  laboratorium: Laboratorium | undefined;
  koordinatPerangkat: KoordinatPerangkat | null;
  jarakMeter: number | null;
  dalamRadius: boolean;
}

/**
 * Peta lokasi & radius presensi (FR-18) memakai Leaflet + OpenStreetMap di dalam WebView
 * (tanpa Google Maps API Key, siap build EAS Android).
 * - Marker laboratorium berwarna BIRU (#208AEF).
 * - Marker pengguna berwarna MERAH (#EF4444).
 * - Posisi perangkat dikirim lewat injectJavaScript agar peta tidak reload saat GPS bergerak.
 */
export function PetaLokasiPresensi({
  laboratorium,
  koordinatPerangkat,
  jarakMeter,
  dalamRadius,
}: PetaLokasiPresensiProps) {
  const webRef = useRef<WebView | null>(null);
  const [readyHtml, setReadyHtml] = useState<string | null>(null);
  const [failedHtml, setFailedHtml] = useState<string | null>(null);

  const lab = laboratorium;
  const html = useMemo(() => {
    if (!lab) return '';
    return buatHtmlPetaLokasiPresensi({ lab });
  }, [lab]);

  const siap = html.length > 0 && readyHtml === html;
  const gagal = html.length > 0 && failedHtml === html;

  const sinkron = useCallback(() => {
    if (!webRef.current || !lab) return;
    const js = koordinatPerangkat
      ? `window.perbarui && window.perbarui(${koordinatPerangkat.latitude}, ${koordinatPerangkat.longitude}, ${dalamRadius}, ${jarakMeter === null ? 'null' : jarakMeter}); true;`
      : 'window.hapusPerangkat && window.hapusPerangkat(); true;';
    webRef.current.injectJavaScript(js);
  }, [lab, koordinatPerangkat, dalamRadius, jarakMeter]);

  useEffect(() => {
    if (siap) sinkron();
  }, [siap, sinkron]);

  const jalankan = (js: string) => webRef.current?.injectJavaScript(`${js}; true;`);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type?: string; status?: string };
      if (msg.type === 'ready') setReadyHtml(html);
      else if (msg.type === 'status') setFailedHtml(msg.status === 'gagal' ? html : null);
    } catch {
      if (e.nativeEvent.data === 'gagal') setFailedHtml(html);
      else if (e.nativeEvent.data === 'ok') setFailedHtml(null);
    }
  };

  if (!lab) {
    return (
      <View style={styles.fallbackBox}>
        <Ikon nama="lokasi" size={28} color={W.sub} />
        <Text style={styles.fallbackText}>
          Koordinat peta laboratorium belum tersedia untuk ruangan ini.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.mapWrap}>
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html, baseUrl: MAP_WEBVIEW_BASE_URL }}
          userAgent={MAP_WEBVIEW_USER_AGENT}
          style={styles.map}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
          mixedContentMode="compatibility"
          setSupportMultipleWindows={false}
          scrollEnabled={false}
          nestedScrollEnabled
          onLoadEnd={() => setReadyHtml(html)}
          onError={() => setFailedHtml(html)}
          onMessage={onMessage}
        />

        {gagal && (
          <View style={styles.overlay} pointerEvents="none">
            <Text style={styles.overlayText}>
              Peta OpenStreetMap tidak dapat dimuat. Periksa koneksi internet. Pemeriksaan lokasi tetap berjalan.
            </Text>
          </View>
        )}

        <View style={styles.controls}>
          <Pressable
            onPress={() => jalankan('window.fokusLab && window.fokusLab()')}
            style={styles.ctrlBtn}
            accessibilityRole="button"
          >
            <Ikon nama="lokasi" size={14} color={W.blue} />
            <Text style={styles.ctrlText}>Titik Lab</Text>
          </Pressable>
          {koordinatPerangkat && (
            <Pressable
              onPress={() => jalankan('window.fokusPerangkat && window.fokusPerangkat()')}
              style={styles.ctrlBtn}
              accessibilityRole="button"
            >
              <Ikon nama="kompas" size={14} color={W.red} />
              <Text style={styles.ctrlText}>Posisi Saya</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: W.blue }]} />
          <Text style={styles.legendText}>
            {lab.nama} ({lab.latitude.toFixed(5)}, {lab.longitude.toFixed(5)}) • radius {lab.radius} m
          </Text>
        </View>
        {koordinatPerangkat && (
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: W.red }]} />
            <Text style={styles.legendText}>
              Posisi Kamu ({koordinatPerangkat.latitude.toFixed(5)}, {koordinatPerangkat.longitude.toFixed(5)})
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  mapWrap: {
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: W.line,
    backgroundColor: '#0F172A',
  },
  map: { flex: 1, backgroundColor: '#0F172A' },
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
  overlayText: { color: W.amber, fontSize: 12, fontWeight: '600', lineHeight: 17 },
  controls: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 8,
  },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(18, 19, 22, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: W.line,
  },
  ctrlText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 4,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: W.sub },
  fallbackBox: {
    backgroundColor: W.bg,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: W.line,
  },
  fallbackText: { fontSize: 12, color: W.sub, textAlign: 'center' },
});
