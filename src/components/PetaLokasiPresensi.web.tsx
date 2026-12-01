import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buatHtmlPetaLokasiPresensi } from '../constants/leafletMapHtml';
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
 * Peta lokasi & radius presensi untuk Web (Leaflet + OpenStreetMap melalui iframe).
 * Marker laboratorium biru (#208AEF), marker pengguna merah (#EF4444).
 */
export function PetaLokasiPresensi({
  laboratorium,
  koordinatPerangkat,
  jarakMeter,
  dalamRadius,
}: PetaLokasiPresensiProps) {
  const html = useMemo(() => {
    if (!laboratorium) return '';
    return buatHtmlPetaLokasiPresensi({
      lab: laboratorium,
      initialUserLat: koordinatPerangkat?.latitude ?? null,
      initialUserLng: koordinatPerangkat?.longitude ?? null,
      initialDalamRadius: dalamRadius,
      initialJarakMeter: jarakMeter,
    });
  }, [laboratorium, koordinatPerangkat, dalamRadius, jarakMeter]);

  if (!laboratorium) {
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
        <iframe
          title={`Peta ${laboratorium.nama}`}
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: W.blue }]} />
          <Text style={styles.legendText}>
            {laboratorium.nama} ({laboratorium.latitude.toFixed(5)}, {laboratorium.longitude.toFixed(5)}) • radius {laboratorium.radius} m
          </Text>
        </View>
        {koordinatPerangkat && (
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: W.red }]} />
            <Text style={styles.legendText}>
              Posisi Kamu ({koordinatPerangkat.latitude.toFixed(5)}, {koordinatPerangkat.longitude.toFixed(5)})
              {jarakMeter !== null ? ` • ${jarakMeter} m` : ''}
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
