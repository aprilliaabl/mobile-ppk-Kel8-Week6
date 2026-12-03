import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MonitoredScheduleItem } from '../features/schedule-monitoring/types';
import { PRAKTO } from './AuthShell';
import { Ikon } from './Ikon';
import { StatusBadge } from './StatusBadge';

export interface ScheduleCardProps {
  item: MonitoredScheduleItem;
  compact?: boolean;
  onPress?: (item: MonitoredScheduleItem) => void;
}

function ScheduleCardBase({ item, compact = false, onPress }: ScheduleCardProps) {
  const { sesi, fase, lokasi, tanggalLabelWib, jamRentangWib, keteranganWaktuWib } = item;
  const sedangBerlangsung = fase === 'berlangsung';

  const detailGedungLantai = [
    lokasi.gedung,
    lokasi.lantaiLabel,
    lokasi.radiusMeter !== null ? `Radius ${lokasi.radiusMeter}m` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  const isi = (
    <View style={styles.rowOuter}>
      <View
        style={[
          styles.accentBar,
          { backgroundColor: sedangBerlangsung ? PRAKTO.green : PRAKTO.primary },
        ]}
      />

      <View style={[styles.body, compact && styles.bodyCompact]}>
        {/* Baris Lencana Fase & Status Sesi */}
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.phasePill,
              sedangBerlangsung ? styles.phasePillLive : styles.phasePillUpcoming,
            ]}
          >
            <View
              style={[
                styles.phaseDot,
                { backgroundColor: sedangBerlangsung ? PRAKTO.green : PRAKTO.primary },
              ]}
            />
            <Text
              style={[
                styles.phaseText,
                { color: sedangBerlangsung ? PRAKTO.green : PRAKTO.primary },
              ]}
            >
              {sedangBerlangsung ? 'SEDANG BERLANGSUNG' : 'AKAN DATANG'}
            </Text>
          </View>

          <StatusBadge status={sesi.status} />
        </View>

        {/* Judul Praktikum & Kelas */}
        <View style={styles.titleBlock}>
          <Text style={styles.namaPraktikum} numberOfLines={2}>
            {sesi.nama}
          </Text>
          <Text style={styles.metaKelas} numberOfLines={1}>
            Kelas {sesi.kelas} • {sesi.jumlahPeserta} peserta terdaftar
          </Text>
        </View>

        {/* Detail Lokasi Pelaksanaan */}
        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <View style={styles.iconBadge}>
              <Ikon nama="lokasi" size={15} color={PRAKTO.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle} numberOfLines={1}>
                {lokasi.namaLokasi}
                {lokasi.kodeLab && lokasi.kodeLab !== lokasi.namaLokasi
                  ? ` (${lokasi.kodeLab})`
                  : ''}
              </Text>
              <Text style={styles.infoSub} numberOfLines={1}>
                {detailGedungLantai || `Ruang sesi: ${lokasi.ruangSesi}`}
              </Text>
            </View>
          </View>

          <View style={styles.infoDivider} />

          {/* Detail Waktu Pelaksanaan WIB */}
          <View style={styles.infoRow}>
            <View
              style={[
                styles.iconBadge,
                sedangBerlangsung && { backgroundColor: PRAKTO.greenSoft },
              ]}
            >
              <Ikon
                nama="jam"
                size={15}
                color={sedangBerlangsung ? PRAKTO.green : PRAKTO.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle} numberOfLines={1}>
                {tanggalLabelWib} • {jamRentangWib}
              </Text>
              <Text
                style={[
                  styles.infoSub,
                  sedangBerlangsung && { color: PRAKTO.green, fontWeight: '700' },
                ]}
                numberOfLines={1}
              >
                {keteranganWaktuWib}
              </Text>
            </View>
          </View>
        </View>

        {!compact && !!sesi.catatan && (
          <View style={styles.catatanRow}>
            <Ikon nama="catatan" size={13} color={PRAKTO.sub} />
            <Text style={styles.catatanText} numberOfLines={2}>
              Catatan Asprak: {sesi.catatan}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={() => onPress(item)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          sedangBerlangsung && styles.cardActive,
          pressed && styles.cardPressed,
        ]}
      >
        {isi}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, sedangBerlangsung && styles.cardActive]}>
      {isi}
    </View>
  );
}

/** Kartu presentational jadwal praktikum lengkap dengan lokasi dan waktu WIB (FR-08). */
export const ScheduleCard = memo(ScheduleCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    overflow: 'hidden',
  },
  cardActive: {
    borderColor: PRAKTO.greenBorder,
    borderWidth: 1.5,
  },
  cardPressed: {
    opacity: 0.9,
  },
  rowOuter: {
    flexDirection: 'row',
  },
  accentBar: {
    width: 5,
  },
  body: {
    flex: 1,
    padding: 15,
    gap: 11,
  },
  bodyCompact: {
    padding: 13,
    gap: 9,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  phasePillLive: {
    backgroundColor: PRAKTO.greenSoft,
    borderColor: PRAKTO.greenBorder,
  },
  phasePillUpcoming: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderColor: PRAKTO.greenBorder,
  },
  phaseDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 999,
  },
  phaseText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  titleBlock: {
    gap: 3,
  },
  namaPraktikum: {
    fontSize: 16,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.2,
  },
  metaKelas: {
    fontSize: 12.5,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  infoBox: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    padding: 11,
    gap: 9,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: PRAKTO.text,
  },
  infoSub: {
    fontSize: 11.5,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  infoDivider: {
    height: 1,
    backgroundColor: PRAKTO.border,
  },
  catatanRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingTop: 2,
  },
  catatanText: {
    flex: 1,
    fontSize: 12,
    color: PRAKTO.sub,
    lineHeight: 17,
  },
});
