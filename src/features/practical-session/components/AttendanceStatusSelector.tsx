import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { BottomSheet } from '../../../components/BottomSheet';
import { Button } from '../../../components/Button';
import { Ikon, type NamaIkon } from '../../../components/Ikon';
import type {
  SessionAttendanceRow,
  StatusKehadiranAkhir,
  TargetStatusPresensiAsprak,
} from '../types';

export interface AttendanceStatusSelectorProps {
  visible: boolean;
  baris: SessionAttendanceRow | null;
  sesiDitutup: boolean;
  onClose: () => void;
  onSelectStatus: (baris: SessionAttendanceRow, target: TargetStatusPresensiAsprak) => void;
}

interface OpsiStatus {
  target: TargetStatusPresensiAsprak;
  label: string;
  deskripsi: string;
  ikon: NamaIkon;
  accent: string;
  bg: string;
  border: string;
}

function cocokDenganStatusSaatIni(
  statusSaatIni: StatusKehadiranAkhir,
  target: TargetStatusPresensiAsprak
): boolean {
  if (target === 'TIDAK_HADIR') {
    return statusSaatIni === 'ALFA' || statusSaatIni === 'BELUM_HADIR';
  }
  return statusSaatIni === target;
}

/** Pemilih status kehadiran manual oleh Asprak sebelum diteruskan ke modal konfirmasi (FR-12). */
export function AttendanceStatusSelector({
  visible,
  baris,
  sesiDitutup,
  onClose,
  onSelectStatus,
}: AttendanceStatusSelectorProps) {
  if (!baris) return null;

  const opsi: OpsiStatus[] = [
    {
      target: 'TEPAT_WAKTU',
      label: 'Hadir Tepat Waktu',
      deskripsi: 'Mencatat hadir tanpa keterlambatan; denda belum lunas (bila ada) otomatis dibebaskan.',
      ikon: 'centang',
      accent: PRAKTO.green,
      bg: PRAKTO.greenSoft,
      border: PRAKTO.greenBorder,
    },
    {
      target: 'TERLAMBAT',
      label: 'Hadir Terlambat',
      deskripsi: 'Mencatat hadir melewati batas toleransi dan membuat tagihan denda secara atomic.',
      ikon: 'jam',
      accent: PRAKTO.amber,
      bg: PRAKTO.amberSoft,
      border: PRAKTO.amberBorder,
    },
    {
      target: 'IZIN',
      label: 'Izin Disetujui',
      deskripsi: 'Menetapkan status izin (excused absence), menghapus presensi hadir, dan membebaskan denda.',
      ikon: 'catatan',
      accent: PRAKTO.primary,
      bg: PRAKTO.emeraldSoft,
      border: PRAKTO.greenBorder,
    },
    {
      target: 'TIDAK_HADIR',
      label: sesiDitutup ? 'Tandai Alfa (Tidak Hadir)' : 'Batalkan Kehadiran (Belum Hadir)',
      deskripsi: 'Menghapus catatan kehadiran sesi ini dan membebaskan tagihan denda belum lunas.',
      ikon: 'kunci',
      accent: PRAKTO.red,
      bg: PRAKTO.redSoft,
      border: PRAKTO.redBorder,
    },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Kelola Status Presensi"
      theme="light"
    >
      <View style={styles.studentCard}>
        <Text style={styles.studentName}>{baris.nama}</Text>
        <Text style={styles.studentMeta}>
          NIM {baris.nim} • Kelas {baris.kelas}
        </Text>
      </View>

      <View style={styles.optionsList}>
        {opsi.map((item) => {
          const aktif = cocokDenganStatusSaatIni(baris.status, item.target);
          return (
            <Pressable
              key={item.target}
              disabled={aktif}
              onPress={() => onSelectStatus(baris, item.target)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.optionBtn,
                aktif && {
                  backgroundColor: item.bg,
                  borderColor: item.border,
                  opacity: 0.85,
                },
                pressed && !aktif && styles.pressed,
              ]}
            >
              <View style={[styles.iconWrap, { backgroundColor: item.bg }]}>
                <Ikon nama={item.ikon} size={17} color={item.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.optionTitle}>{item.label}</Text>
                  {aktif && (
                    <Text style={[styles.currentTag, { color: item.accent }]}>
                      Saat ini
                    </Text>
                  )}
                </View>
                <Text style={styles.optionDesc}>{item.deskripsi}</Text>
              </View>
              {!aktif && <Ikon nama="panah" size={16} color={PRAKTO.muted} />}
            </Pressable>
          );
        })}
      </View>

      <Button label="Tutup" variant="ghost" onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  studentCard: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    padding: 12,
    gap: 2,
  },
  studentName: {
    fontSize: 15,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  studentMeta: {
    fontSize: 12.5,
    color: PRAKTO.sub,
  },
  optionsList: {
    gap: 9,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: PRAKTO.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    padding: 12,
  },
  pressed: {
    opacity: 0.85,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  currentTag: {
    fontSize: 11,
    fontWeight: '800',
  },
  optionDesc: {
    fontSize: 12,
    color: PRAKTO.sub,
    lineHeight: 17,
  },
});
