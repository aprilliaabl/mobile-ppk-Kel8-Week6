import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { buatHtmlPetaLaboratorium } from '../constants/leafletMapHtml';
import { useLaboratoriumList } from '../constants/laboratoriumStore';
import { useSesiList } from '../constants/sesiStore';
import type { Laboratorium } from '../constants/types';
import { W } from '../constants/warna';
import { PRAKTO } from './AuthShell';

const DEFAULT_CENTER = { lat: -7.047909, lng: 110.440866 };

/**
 * Peta Interaktif Laboratorium untuk Web (Leaflet + OpenStreetMap melalui iframe).
 * - Marker laboratorium berwarna BIRU (#208AEF).
 * - Marker posisi pengguna berwarna MERAH (#EF4444).
 */
export function PetaLaboratoriumView({ theme = 'dark' }: { theme?: 'dark' | 'light' } = {}) {
  const isLight = theme === 'light';
  const labList = useLaboratoriumList();
  const sesiList = useSesiList();
  const [lokasiUser, setLokasiUser] = useState<Location.LocationObjectCoords | null>(null);
  const [izinLokasi, setIzinLokasi] = useState<'granted' | 'denied' | 'pending'>('pending');
  const [selectedLab, setSelectedLab] = useState<Laboratorium | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (!p.granted) {
          setIzinLokasi('denied');
          return;
        }
        setIzinLokasi('granted');
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!cancelled) setLokasiUser(loc.coords);
      } catch {
        if (!cancelled) setIzinLokasi('denied');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const html = useMemo(() => {
    const center = selectedLab ?? labList[0];
    return buatHtmlPetaLaboratorium({
      labs: labList,
      centerLat: center?.latitude ?? DEFAULT_CENTER.lat,
      centerLng: center?.longitude ?? DEFAULT_CENTER.lng,
      initialUserLat: lokasiUser?.latitude ?? null,
      initialUserLng: lokasiUser?.longitude ?? null,
      initialSelectedLabId: selectedLab?.id ?? null,
    });
  }, [labList, lokasiUser, selectedLab]);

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
        line: W.line,
        text: W.text,
        sub: W.sub,
        accent: W.blue,
        accentSoft: W.blueSoft,
        green: W.green,
      };

  return (
    <View style={[styles.container, { backgroundColor: pal.bg }, isLight && { paddingBottom: 96 }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: pal.text }]}>Peta Interaktif Laboratorium</Text>
          <Text style={[styles.subtitle, { color: pal.sub }]}>
            Marker biru adalah laboratorium • titik merah adalah posisimu
          </Text>
        </View>
        <View style={[styles.gpsBadge, { backgroundColor: pal.card, borderColor: pal.line }]}>
          <Text style={[styles.gpsText, { color: izinLokasi === 'granted' ? pal.green : W.amber }]}>
            {izinLokasi === 'granted' ? 'GPS Aktif' : 'Cek Izin GPS'}
          </Text>
        </View>
      </View>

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
              : 'Posisi Kamu (belum tersedia)'}
          </Text>
        </View>
      </View>

      <View style={[styles.mapContainer, { borderColor: pal.line }]}>
        <iframe
          title="Peta Laboratorium"
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
      </View>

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
              onPress={() => setSelectedLab(aktif ? null : lab)}
            >
              <Text style={[styles.labNama, { color: pal.text }, aktif && { color: pal.accent }]} numberOfLines={1}>
                {lab.nama}
              </Text>
              <Text style={[styles.labKode, { color: pal.accent }]}>
                {lab.kode} • Radius {lab.radius ?? 25}m
              </Text>
              <Text style={[styles.labGedung, { color: pal.sub }]} numberOfLines={1}>
                {lab.gedung}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {selectedLab && (() => {
        const { sedangBerlangsung, berikutnya } = getAktivitasLab(selectedLab);
        return (
          <View style={[styles.infoBox, { backgroundColor: pal.card, borderColor: pal.line }]}>
            <Text style={[styles.labNama, { color: pal.text }]}>{selectedLab.nama}</Text>
            <Text style={[styles.labGedung, { color: pal.sub }]}>
              {selectedLab.kode} • {selectedLab.gedung} • Radius {selectedLab.radius ?? 25}m • Grace {selectedLab.gracePeriodMinutes ?? 15} menit
            </Text>
            <Text style={[styles.labGedung, { color: pal.sub }]}>
              Berlangsung: {sedangBerlangsung ? `${sedangBerlangsung.nama} (${sedangBerlangsung.kelas})` : 'Tidak ada'}
              {' • '}Berikutnya: {berikutnya ? `${berikutnya.nama} (${berikutnya.kelas})` : 'Belum ada'}
            </Text>
          </View>
        );
      })()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: W.bg, padding: 16, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 19, fontWeight: '800', color: W.text },
  subtitle: { fontSize: 12, color: W.sub, marginTop: 2 },
  gpsBadge: { backgroundColor: W.cardAlt, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: W.line },
  gpsText: { fontSize: 11, fontWeight: '800' },
  legendBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontSize: 11, color: W.sub, fontWeight: '600' },
  mapContainer: { flex: 1, minHeight: 300, borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: W.line, backgroundColor: '#0F172A' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: W.text },
  labScrollWrap: { flexGrow: 0 },
  labListScroll: { gap: 10, paddingBottom: 4 },
  labCard: { backgroundColor: W.card, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: W.line, width: 220, gap: 4 },
  labCardAktif: { borderColor: W.blue, backgroundColor: W.blueSoft },
  labNama: { fontSize: 14, fontWeight: '800', color: W.text },
  labNamaAktif: { color: W.blue },
  labKode: { fontSize: 12, color: W.blue, fontWeight: '700' },
  labGedung: { fontSize: 11, color: W.sub },
  infoBox: { backgroundColor: W.card, borderRadius: 14, padding: 12, gap: 4, borderWidth: 1, borderColor: W.line },
});
