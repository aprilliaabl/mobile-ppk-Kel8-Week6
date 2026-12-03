import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { buatHtmlPetaPilihLokasi } from '../constants/leafletMapHtml';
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
 * Peta pemilih koordinat laboratorium untuk Web (Leaflet + OpenStreetMap melalui iframe).
 * Ketuk peta atau geser pin biru untuk mengisi latitude & longitude secara otomatis.
 */
export function PetaPilihLokasi({
  latitude,
  longitude,
  radius = 25,
  label = 'Titik Lab',
  onPick,
}: PetaPilihLokasiProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  const [initialParams] = useState(() => ({
    lat: latitude,
    lng: longitude,
    radius,
    label,
  }));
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

  useEffect(() => {
    const handleMessage = (ev: MessageEvent) => {
      if (iframeRef.current && ev.source !== iframeRef.current.contentWindow) return;
      try {
        const msg =
          typeof ev.data === 'string'
            ? (JSON.parse(ev.data) as { type?: string; lat?: number; lng?: number })
            : (ev.data as { type?: string; lat?: number; lng?: number });
        if (
          msg?.type === 'pickCoord' &&
          typeof msg.lat === 'number' &&
          typeof msg.lng === 'number'
        ) {
          onPickRef.current(msg.lat, msg.lng);
        }
      } catch {
        // Abaikan pesan selain JSON koordinat.
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({
        type: 'setTitik',
        lat: latitude,
        lng: longitude,
        radius,
        label: label || 'Titik Lab',
        fokus: false,
      }),
      '*'
    );
  }, [latitude, longitude, radius, label]);

  const ambilLokasiSaya = async () => {
    if (loadingGps) return;
    setLoadingGps(true);
    setGpsNotice(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsNotice('Izin lokasi ditolak. Aktifkan izin lokasi browser atau ketuk peta langsung.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const { latitude: uLat, longitude: uLng } = pos.coords;
      setUserLoc({ lat: uLat, lng: uLng });
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ type: 'setUser', lat: uLat, lng: uLng }),
        '*'
      );
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({
          type: 'setTitik',
          lat: uLat,
          lng: uLng,
          radius,
          label: label || 'Titik Lab',
          fokus: true,
        }),
        '*'
      );
      onPick(uLat, uLng);
    } catch {
      setGpsNotice('Gagal mengambil lokasi browser. Ketuk peta langsung untuk menentukan titik.');
    } finally {
      setLoadingGps(false);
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
        <iframe
          ref={iframeRef}
          title="Pilih Titik Laboratorium"
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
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
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: W.sub },
});
