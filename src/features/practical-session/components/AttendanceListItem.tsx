import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { inisial } from '../../../constants/format';
import { warnaAvatar } from '../../../constants/warna';
import type { SessionAttendanceRow, StatusKehadiranAkhir } from '../types';

export interface AttendanceListItemProps {
  item: SessionAttendanceRow;
  onManage?: (item: SessionAttendanceRow) => void;
  onInspectLeave?: (item: SessionAttendanceRow) => void;
}

const BADGE_PRESENSI: Record<
  StatusKehadiranAkhir,
  { label: string; bg: string; fg: string; border: string }
> = {
  TEPAT_WAKTU: {
    label: 'TEPAT WAKTU',
    bg: PRAKTO.greenSoft,
    fg: PRAKTO.green,
    border: PRAKTO.greenBorder,
  },
  TERLAMBAT: {
    label: 'TERLAMBAT',
    bg: PRAKTO.amberSoft,
    fg: PRAKTO.amber,
    border: PRAKTO.amberBorder,
  },
  IZIN: {
    label: 'IZIN',
    bg: PRAKTO.emeraldSoft,
    fg: PRAKTO.primary,
    border: PRAKTO.greenBorder,
  },
  BELUM_HADIR: {
    label: 'BELUM HADIR',
    bg: PRAKTO.track,
    fg: PRAKTO.sub,
    border: PRAKTO.border,
  },
  ALFA: {
    label: 'ALFA',
    bg: PRAKTO.redSoft,
    fg: PRAKTO.red,
    border: PRAKTO.redBorder,
  },
};

function labelDenda(status: string): { teks: string; bg: string; fg: string } {
  if (status === 'LUNAS') return { teks: 'Denda Lunas', bg: PRAKTO.greenSoft, fg: PRAKTO.green };
  if (status === 'DIBEBASKAN') return { teks: 'Denda Dibebaskan', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary };
  if (status === 'PENDING') return { teks: 'Denda Pending', bg: PRAKTO.amberSoft, fg: PRAKTO.amber };
  return { teks: 'Denda Belum Bayar', bg: PRAKTO.redSoft, fg: PRAKTO.red };
}

function AttendanceListItemBase({
  item,
  onManage,
  onInspectLeave,
}: AttendanceListItemProps) {
  const badge = BADGE_PRESENSI[item.status];
  const adaIzinPending = item.izin?.status === 'pending';
  const infoDenda = item.denda ? labelDenda(item.denda.status) : null;

  return (
    <View style={styles.card}>
      <View style={[styles.avatar, { backgroundColor: warnaAvatar(item.nama) }]}>
        <Text style={styles.avatarText}>{inisial(item.nama)}</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>
            {item.nama}
          </Text>
          <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
            <Text style={[styles.badgeText, { color: badge.fg }]}>{badge.label}</Text>
          </View>
        </View>

        <Text style={styles.meta} numberOfLines={1}>
          NIM {item.nim}
          {item.waktuKehadiran ? ` • Hadir ${item.waktuKehadiran} WIB` : ''}
          {item.status === 'TERLAMBAT' && item.menitTerlambat > 0
            ? ` (+${item.menitTerlambat} mnt)`
            : ''}
        </Text>

        <View style={styles.bottomRow}>
          <View style={styles.tagsWrap}>
            {item.dicatatOlehAsprak && (
              <View style={styles.manualTag}>
                <Text style={styles.manualTagText}>Diatur Asprak</Text>
              </View>
            )}
            {infoDenda && (
              <View style={[styles.dendaTag, { backgroundColor: infoDenda.bg }]}>
                <Text style={[styles.dendaTagText, { color: infoDenda.fg }]}>
                  {infoDenda.teks}
                </Text>
              </View>
            )}
            {adaIzinPending && (
              <Pressable
                disabled={!onInspectLeave}
                onPress={() => onInspectLeave?.(item)}
                accessibilityRole={onInspectLeave ? 'button' : undefined}
                style={styles.pendingLeaveTag}
              >
                <Text style={styles.pendingLeaveText}>Ada izin menunggu →</Text>
              </Pressable>
            )}
          </View>

          {onManage && (
            <Pressable
              onPress={() => onManage(item)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.manageBtn, pressed && { opacity: 0.78 }]}
            >
              <Text style={styles.manageBtnText}>Ubah</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/** Item FlatList bermemo untuk menampilkan dan mengelola presensi satu praktikan (FR-12). */
export const AttendanceListItem = memo(AttendanceListItemBase);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  content: {
    flex: 1,
    gap: 5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  meta: {
    fontSize: 12,
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  manualTag: {
    backgroundColor: PRAKTO.track,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 7,
  },
  manualTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  dendaTag: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 7,
  },
  dendaTagText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  pendingLeaveTag: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 7,
  },
  pendingLeaveText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: PRAKTO.amber,
  },
  manageBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
  },
  manageBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
});
