import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { LabStatusBadge } from '../../../components/LabStatusBadge';
import { StatusBadge } from '../../../components/StatusBadge';
import type { LabActivityItem } from '../types';
import { formatRentangJamWib, formatTanggalRingkasWib } from '../utils/wibTime';

export interface LabOverviewCardProps {
  item: LabActivityItem;
  acuanSekarang?: Date;
  onPress?: (item: LabActivityItem) => void;
}

function LabOverviewCardBase({
  item,
  acuanSekarang,
  onPress,
}: LabOverviewCardProps) {
  const {
    laboratorium,
    statusKegiatan,
    jumlahPraktikan,
    sesiAktif,
    sesiBerikutnya,
    jumlahAntreanSesi,
  } = item;

  const sedangAktif = statusKegiatan === 'aktif';
  const lokasiBaris = [
    laboratorium.kode,
    laboratorium.gedung,
    laboratorium.lantai ? `Lt. ${laboratorium.lantai}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  const isiKartu = (
    <>
      {/* Header Laboratorium & Status Kegiatan */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.iconCircle,
            sedangAktif && { backgroundColor: PRAKTO.greenSoft },
          ]}
        >
          <Ikon
            nama="lab"
            size={18}
            color={sedangAktif ? PRAKTO.green : PRAKTO.primary}
          />
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.labNama} numberOfLines={1}>
            {laboratorium.nama}
          </Text>
          <Text style={styles.labLokasi} numberOfLines={1}>
            {lokasiBaris}
          </Text>
        </View>

        <LabStatusBadge status={statusKegiatan} size="sm" />
      </View>

      {/* Meta Praktikan & Konfigurasi */}
      <View style={styles.metaRow}>
        <View style={styles.metaPill}>
          <Ikon nama="grup" size={13} color={PRAKTO.primary} />
          <Text style={styles.metaPillText}>{jumlahPraktikan} praktikan</Text>
        </View>

        <View style={styles.metaPill}>
          <Ikon nama="lokasi" size={13} color={PRAKTO.sub} />
          <Text style={styles.metaPillMuted}>Radius {laboratorium.radius} m</Text>
        </View>

        {!!laboratorium.mataKuliah && (
          <View style={styles.metaPill}>
            <Text style={styles.metaPillMuted} numberOfLines={1}>
              {laboratorium.mataKuliah}
            </Text>
          </View>
        )}
      </View>

      {/* Ringkasan Kegiatan Saat Ini / Berikutnya */}
      {sesiAktif ? (
        <View style={styles.activeBox}>
          <View style={styles.boxTopRow}>
            <Text style={styles.activeBoxLabel}>KEGIATAN BERLANGSUNG</Text>
            <StatusBadge status={sesiAktif.status} />
          </View>
          <Text style={styles.sesiNama} numberOfLines={1}>
            {sesiAktif.nama}
          </Text>
          <View style={styles.sesiWaktuRow}>
            <Ikon nama="jam" size={13} color={PRAKTO.green} />
            <Text style={styles.sesiMetaAktif} numberOfLines={1}>
              Kelas {sesiAktif.kelas} •{' '}
              {formatRentangJamWib(sesiAktif.waktuMulai, sesiAktif.waktuSelesai)}
            </Text>
          </View>
        </View>
      ) : sesiBerikutnya ? (
        <View style={styles.scheduledBox}>
          <View style={styles.boxTopRow}>
            <Text style={styles.scheduledBoxLabel}>JADWAL BERIKUTNYA</Text>
            {jumlahAntreanSesi > 1 && (
              <Text style={styles.antreanText}>
                +{jumlahAntreanSesi - 1} jadwal lagi
              </Text>
            )}
          </View>
          <Text style={styles.sesiNama} numberOfLines={1}>
            {sesiBerikutnya.nama}
          </Text>
          <View style={styles.sesiWaktuRow}>
            <Ikon nama="jadwal" size={13} color={PRAKTO.amber} />
            <Text style={styles.sesiMetaScheduled} numberOfLines={1}>
              Kelas {sesiBerikutnya.kelas} •{' '}
              {formatTanggalRingkasWib(sesiBerikutnya.waktuMulai, acuanSekarang)} (
              {formatRentangJamWib(
                sesiBerikutnya.waktuMulai,
                sesiBerikutnya.waktuSelesai
              )}
              )
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.idleBox}>
          <Text style={styles.idleText}>
            Tidak ada praktikum yang sedang berlangsung maupun terjadwal saat ini.
          </Text>
        </View>
      )}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={() => onPress(item)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          sedangAktif && styles.cardActive,
          pressed && styles.cardPressed,
        ]}
      >
        {isiKartu}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, sedangAktif && styles.cardActive]}>
      {isiKartu}
    </View>
  );
}

/** Kartu status operasional per laboratorium, di-memoisasi untuk performa render FlatList. */
export const LabOverviewCard = memo(LabOverviewCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 11,
  },
  cardActive: {
    borderColor: PRAKTO.greenBorder,
    borderWidth: 1.5,
  },
  cardPressed: {
    opacity: 0.9,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labNama: {
    fontSize: 15.5,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.2,
  },
  labLokasi: {
    fontSize: 12,
    color: PRAKTO.sub,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PRAKTO.track,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: '100%',
  },
  metaPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.primary,
  },
  metaPillMuted: {
    fontSize: 12,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  activeBox: {
    backgroundColor: PRAKTO.greenSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    borderRadius: 13,
    padding: 12,
    gap: 4,
  },
  scheduledBox: {
    backgroundColor: PRAKTO.amberSoft,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
    borderRadius: 13,
    padding: 12,
    gap: 4,
  },
  idleBox: {
    backgroundColor: PRAKTO.bg,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  boxTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  activeBoxLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: PRAKTO.green,
    letterSpacing: 0.6,
  },
  scheduledBoxLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: PRAKTO.amber,
    letterSpacing: 0.6,
  },
  antreanText: {
    fontSize: 11,
    fontWeight: '700',
    color: PRAKTO.amber,
  },
  sesiNama: {
    fontSize: 14,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  sesiWaktuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  sesiMetaAktif: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: PRAKTO.green,
  },
  sesiMetaScheduled: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: PRAKTO.amber,
  },
  idleText: {
    fontSize: 12,
    color: PRAKTO.sub,
    lineHeight: 17,
  },
});
