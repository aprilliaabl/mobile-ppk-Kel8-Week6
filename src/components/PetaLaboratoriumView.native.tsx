import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  buatHtmlPetaLaboratorium,
  MAP_WEBVIEW_BASE_URL,
  MAP_WEBVIEW_USER_AGENT,
} from '../constants/leafletMapHtml';
import { useLaboratoriumList } from '../constants/laboratoriumStore';
import { useSesiList } from '../constants/sesiStore';
import type { Laboratorium } from '../constants/types';
import { W } from '../constants/warna';
import { PRAKTO } from './AuthShell';
import { Ikon } from './Ikon';

const DEFAULT_CENTER = { lat: -7.047909, lng: 110.440866 };

/**
 * Peta Interaktif Laboratorium (Android & iOS Native — EAS Build ready).
 * Menggunakan Leaflet + OpenStreetMap di dalam WebView (tanpa Google Maps API Key).
 * - Marker laboratorium berwarna BIRU (#208AEF).
 * - Marker lokasi pengguna berwarna MERAH (#EF4444) dan diperbarui live tanpa reload WebView.
 */
export function PetaLaboratoriumView({ theme = 'dark' }: { theme?: 'dark' | 'light' } = {}) {
  const insets = useSafeAreaInsets();
  const isLight = theme === 'light';
  const labList = useLaboratoriumList();
  const sesiList = useSesiList();

  const webRef = useRef<WebView | null>(null);
  const [readyHtml, setReadyHtml] = useState<string | null>(null);
  const [failedHtml, setFailedHtml] = useState<string | null>(null);
  const [lokasiUser, setLokasiUser] = useState<Location.LocationObjectCoords | null>(null);
  const [izinLokasi, setIzinLokasi] = useState<'granted' | 'denied' | 'pending'>('pending');
  const [selectedLab, setSelectedLab] = useState<Laboratorium | null>(null);

  useEffect(() => {
    let subscriber: Location.LocationSubscription | null = null;
    let aktif = true;

    async function inisialisasiLokasi() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!aktif) return;

        if (status !== 'granted') {
          setIzinLokasi('denied');
          return;
        }

        setIzinLokasi('granted');

        const lokasiAwal = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!aktif) return;
        setLokasiUser(lokasiAwal.coords);

        subscriber = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 2,
            timeInterval: 3000,
          },
          (newLoc) => {
            if (aktif) setLokasiUser(newLoc.coords);
          }
        );
      } catch (err) {
        console.warn('[PetaLab] Gagal membaca lokasi:', err);
        if (aktif) setIzinLokasi('denied');
      }
    }

    void inisialisasiLokasi();

    return () => {
      aktif = false;
      subscriber?.remove();
    };
  }, []);

  // Kunci stabil daftar lab: HTML hanya dibangun ulang bila daftar/koordinat lab berubah,
  // BUKAN setiap kali GPS bergerak atau lab diklik.
  const labsSignature = useMemo(
    () =>
      labList
        .map((l) => `${l.id}:${l.latitude}:${l.longitude}:${l.radius}:${l.gracePeriodMinutes}:${l.nama}`)
        .join('|'),
    [labList]
  );

  const html = useMemo(() => {
    const first = labList[0];
    return buatHtmlPetaLaboratorium({
      labs: labList,
      centerLat: first?.latitude ?? DEFAULT_CENTER.lat,
      centerLng: first?.longitude ?? DEFAULT_CENTER.lng,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labsSignature]);

  const siap = readyHtml === html;
  const gagalPeta = failedHtml === html;

  const jalankanJs = useCallback((js: string) => {
    webRef.current?.injectJavaScript(`${js}; true;`);
  }, []);

  // Kirim pembaruan posisi pengguna (marker MERAH) ke peta secara halus.
  useEffect(() => {
    if (!siap || !lokasiUser) return;
    jalankanJs(
      `window.perbaruiPosisiUser && window.perbaruiPosisiUser(${lokasiUser.latitude}, ${lokasiUser.longitude}, false)`
    );
  }, [siap, lokasiUser, jalankanJs]);

  // Fokuskan marker laboratorium (BIRU) saat dipilih dari kartu atau peta.
  useEffect(() => {
    if (!siap) return;
    const arg = selectedLab ? JSON.stringify(selectedLab.id) : 'null';
    jalankanJs(`window.pilihLab && window.pilihLab(${arg})`);
  }, [siap, selectedLab, jalankanJs]);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(e.nativeEvent.data) as {
          type?: string;
          status?: string;
          id?: string;
        };
        if (msg.type === 'ready') {
          setReadyHtml(html);
        } else if (msg.type === 'status') {
          setFailedHtml(msg.status === 'gagal' ? html : null);
        } else if (msg.type === 'selectLab' && msg.id) {
          const found = labList.find((l) => l.id === msg.id);
          if (found) setSelectedLab(found);
        }
      } catch {
        if (e.nativeEvent.data === 'gagal') setFailedHtml(html);
        else if (e.nativeEvent.data === 'ok') setFailedHtml(null);
      }
    },
    [html, labList]
  );

  const getAktivitasLab = (lab: Laboratorium) => {
    const sesiDiLab = sesiList.filter(
      (s) =>
        s.laboratoriumId === lab.id ||
        s.ruang.toLowerCase().includes(lab.kode.toLowerCase()) ||
        s.ruang.toLowerCase().includes(lab.nama.toLowerCase())
    );
    return {
      sedangBerlangsung: sesiDiLab.find((s) => s.status === 'dibuka'),
      berikutnya: sesiDiLab.find((s) => s.status === 'belum_dibuka'),
    };
  };

  const pal = isLight
    ? {
        bg: PRAKTO.bg,
        card: PRAKTO.card,
        cardAlt: PRAKTO.track,
        line: PRAKTO.border,
        text: PRAKTO.text,
        sub: PRAKTO.sub,
        accent: PRAKTO.primary,
        accentSoft: PRAKTO.emeraldSoft,
        green: PRAKTO.green,
      }
    : {
        bg: W.bg,
        card: W.card,
        cardAlt: W.cardAlt,
        line: W.line,
        text: W.text,
        sub: W.sub,
        accent: W.blue,
        accentSoft: W.blueSoft,
        green: W.green,
      };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: pal.bg,
          paddingTop: isLight ? insets.top + 12 : 16,
          paddingBottom: isLight ? insets.bottom + 94 : 16,
        },
      ]}
    >
      {/* Header */}
      <View style={[styles.header, isLight && { marginTop: 0 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: pal.text }]}>Peta Interaktif Laboratorium</Text>
          <Text style={[styles.subtitle, { color: pal.sub }]}>
            Ketuk marker biru untuk info lab • titik merah adalah posisimu
          </Text>
        </View>
        <View style={[styles.gpsBadge, { backgroundColor: pal.card, borderColor: pal.line }]}>
          <Text
            style={[
              styles.gpsText,
              { color: izinLokasi === 'granted' ? pal.green : W.amber },
            ]}
          >
            {izinLokasi === 'granted' ? 'GPS Aktif' : 'Cek Izin GPS'}
          </Text>
        </View>
      </View>

      {/* Legenda Warna Marker */}
      <View style={styles.legendBar}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: W.blue }]} />
          <Text style={[styles.legendText, { color: pal.sub }]}>Laboratorium ({labList.length})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: W.red }]} />
          <Text style={[styles.legendText, { color: pal.sub }]}>
            {lokasiUser
              ? `Posisi Kamu (${lokasiUser.latitude.toFixed(4)}, ${lokasiUser.longitude.toFixed(4)})`
              : 'Posisi Kamu (menunggu GPS)'}
          </Text>
        </View>
      </View>

      {/* Peta OpenStreetMap via WebView */}
      <View style={[styles.mapContainer, { borderColor: pal.line }]}>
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
          startInLoadingState
          onLoadEnd={() => setReadyHtml(html)}
          onError={() => setFailedHtml(html)}
          onMessage={onMessage}
        />

        {gagalPeta && (
          <View style={styles.errorOverlay} pointerEvents="none">
            <Text style={styles.errorOverlayText}>
              Peta OpenStreetMap tidak dapat dimuat. Pastikan koneksi internet aktif.
            </Text>
          </View>
        )}

        {selectedLab && (
          <View style={styles.floatingTarget}>
            <Text style={styles.floatingTitle}>Target: {selectedLab.nama}</Text>
            <Text style={styles.floatingSub}>
              {selectedLab.latitude.toFixed(6)}, {selectedLab.longitude.toFixed(6)} • Radius {selectedLab.radius ?? 25}m
            </Text>
          </View>
        )}

        {/* Tombol Kontrol Peta */}
        <View style={styles.mapControls}>
          <Pressable
            onPress={() => jalankanJs('window.fokusSemua && window.fokusSemua()')}
            style={styles.ctrlBtn}
            accessibilityRole="button"
          >
            <Ikon nama="lokasi" size={14} color={W.blue} />
            <Text style={styles.ctrlText}>Semua Lab</Text>
          </Pressable>
          {lokasiUser && (
            <Pressable
              onPress={() => jalankanJs('window.fokusUser && window.fokusUser()')}
              style={styles.ctrlBtn}
              accessibilityRole="button"
            >
              <Ikon nama="kompas" size={14} color={W.red} />
              <Text style={styles.ctrlText}>Posisi Saya</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Daftar Kartu Pilihan Lab */}
      <Text style={[styles.sectionTitle, { color: pal.text }]}>Pilih Marker Laboratorium:</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.labScrollWrap}
        contentContainerStyle={styles.labListScroll}
      >
        {labList.map((lab) => {
          const aktif = selectedLab?.id === lab.id;
          return (
            <Pressable
              key={lab.id}
              style={[
                styles.labCard,
                { backgroundColor: pal.card, borderColor: pal.line },
                aktif && { borderColor: pal.accent, backgroundColor: pal.accentSoft },
              ]}
              onPress={() => setSelectedLab(lab)}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.labNama, { color: pal.text }, aktif && { color: pal.accent }]} numberOfLines={1}>
                  {lab.nama}
                </Text>
                <View style={[styles.badgeRadiusSmall, { backgroundColor: pal.accentSoft }]}>
                  <Text style={[styles.badgeRadiusTextSmall, { color: pal.accent }]}>{lab.radius ?? 25}m</Text>
                </View>
              </View>
              <Text style={[styles.labKode, { color: pal.accent }]}>{lab.kode} • Lantai {lab.lantai ?? 1}</Text>
              <Text style={[styles.labGedung, { color: pal.sub }]} numberOfLines={1}>{lab.gedung}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Bottom Card Detail Lab Terpilih */}
      {selectedLab && (
        <View
          style={[
            styles.bottomCard,
            { backgroundColor: pal.card, borderColor: pal.line },
            isLight && { bottom: insets.bottom + 94 },
          ]}
        >
          <View style={styles.bottomCardHead}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: pal.text }]}>{selectedLab.nama}</Text>
              <Text style={[styles.cardSubtitle, { color: pal.sub }]}>
                {selectedLab.kode} • {selectedLab.gedung} (Lt. {selectedLab.lantai ?? 1})
              </Text>
            </View>
            <Pressable style={[styles.closeBtn, { backgroundColor: pal.cardAlt }]} onPress={() => setSelectedLab(null)}>
              <Text style={[styles.closeBtnText, { color: pal.sub }]}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.badgeRow}>
            <View style={[styles.badgeRadius, { backgroundColor: pal.accentSoft }]}>
              <Text style={[styles.badgeRadiusText, { color: pal.accent }]}>
                Radius: {selectedLab.radius ?? 25}m • Grace: {selectedLab.gracePeriodMinutes ?? 15} mnt
              </Text>
            </View>
            <View style={[styles.badgeCoord, { backgroundColor: pal.cardAlt }]}>
              <Text style={[styles.badgeCoordText, { color: pal.sub }]}>
                {selectedLab.latitude.toFixed(5)}, {selectedLab.longitude.toFixed(5)}
              </Text>
            </View>
          </View>

          {(() => {
            const { sedangBerlangsung, berikutnya } = getAktivitasLab(selectedLab);
            return (
              <View style={[styles.aktivitasBox, { backgroundColor: pal.cardAlt }]}>
                <Text style={[styles.aktivitasHeader, { color: pal.text }]}>Aktivitas Praktikum di Lab Ini:</Text>
                <View style={styles.sesiRow}>
                  <Text style={[styles.sesiStatusLabel, { color: pal.sub }]}>Berlangsung:</Text>
                  {sedangBerlangsung ? (
                    <Text style={[styles.sesiAktifText, { color: pal.green }]} numberOfLines={1}>
                      {sedangBerlangsung.nama} ({sedangBerlangsung.kelas})
                    </Text>
                  ) : (
                    <Text style={[styles.sesiKosongText, { color: pal.sub }]}>Tidak ada praktikum aktif saat ini</Text>
                  )}
                </View>
                <View style={styles.sesiRow}>
                  <Text style={[styles.sesiStatusLabel, { color: pal.sub }]}>Berikutnya:</Text>
                  {berikutnya ? (
                    <Text style={[styles.sesiNextText, { color: pal.accent }]} numberOfLines={1}>
                      {berikutnya.nama} ({berikutnya.kelas})
                    </Text>
                  ) : (
                    <Text style={[styles.sesiKosongText, { color: pal.sub }]}>Belum ada jadwal selanjutnya</Text>
                  )}
                </View>
              </View>
            );
          })()}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: W.bg,
    padding: 16,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: Platform.OS === 'android' ? 24 : 0,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: W.text,
  },
  subtitle: {
    fontSize: 12,
    color: W.sub,
    marginTop: 2,
  },
  gpsBadge: {
    backgroundColor: W.cardAlt,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: W.line,
  },
  gpsText: {
    fontSize: 11,
    fontWeight: '800',
  },
  legendBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingHorizontal: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    color: W.sub,
    fontWeight: '600',
  },
  mapContainer: {
    flex: 1,
    minHeight: 280,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: W.line,
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  errorOverlay: {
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
  errorOverlayText: {
    color: W.amber,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  floatingTarget: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: W.blue,
  },
  floatingTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  floatingSub: {
    color: W.sub,
    fontSize: 10,
    marginTop: 2,
  },
  mapControls: {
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
  ctrlText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: W.text,
  },
  labScrollWrap: {
    flexGrow: 0,
  },
  labListScroll: {
    gap: 10,
    paddingBottom: 4,
  },
  labCard: {
    backgroundColor: W.card,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: W.line,
    width: 220,
    gap: 4,
  },
  labCardAktif: {
    borderColor: W.blue,
    backgroundColor: W.blueSoft,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  labNama: {
    fontSize: 14,
    fontWeight: '800',
    color: W.text,
    flex: 1,
  },
  labNamaAktif: {
    color: W.blue,
  },
  badgeRadiusSmall: {
    backgroundColor: W.blueSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeRadiusTextSmall: {
    color: W.blue,
    fontSize: 10,
    fontWeight: '800',
  },
  labKode: {
    fontSize: 12,
    color: W.blue,
    fontWeight: '700',
  },
  labGedung: {
    fontSize: 11,
    color: W.sub,
  },
  bottomCard: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: W.card,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 8,
    borderWidth: 1,
    borderColor: W.line,
  },
  bottomCardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: W.text,
  },
  cardSubtitle: {
    fontSize: 12,
    color: W.sub,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    backgroundColor: W.cardAlt,
    borderRadius: 12,
  },
  closeBtnText: {
    color: W.sub,
    fontSize: 14,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  badgeRadius: {
    backgroundColor: W.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeRadiusText: {
    fontSize: 11,
    fontWeight: '800',
    color: W.blue,
  },
  badgeCoord: {
    backgroundColor: W.cardAlt,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeCoordText: {
    fontSize: 11,
    color: W.sub,
    fontWeight: '600',
  },
  aktivitasBox: {
    backgroundColor: W.cardAlt,
    borderRadius: 12,
    padding: 10,
    gap: 6,
    marginTop: 2,
  },
  aktivitasHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: W.text,
    marginBottom: 2,
  },
  sesiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sesiStatusLabel: {
    fontSize: 11,
    color: W.sub,
    fontWeight: '600',
  },
  sesiAktifText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '800',
    color: W.green,
  },
  sesiNextText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: W.blue,
  },
  sesiKosongText: {
    fontSize: 11,
    color: W.sub,
    fontStyle: 'italic',
  },
});
