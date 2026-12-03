import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { inisial } from '../../../constants/format';
import type { KategoriIzinAI, PengajuanIzin, StatusIzin } from '../../../constants/types';
import { warnaAvatar } from '../../../constants/warna';
import {
  formatJamWib,
  formatTanggalRingkasWib,
} from '../../lab-monitoring/utils/wibTime';

export interface LeaveRequestCardProps {
  item: PengajuanIzin;
  processing?: boolean;
  onApprove?: (item: PengajuanIzin) => void;
  onReject?: (item: PengajuanIzin) => void;
}

const BADGE_STATUS: Record<
  StatusIzin,
  { label: string; bg: string; fg: string; border: string }
> = {
  pending: {
    label: 'MENUNGGU',
    bg: PRAKTO.amberSoft,
    fg: PRAKTO.amber,
    border: PRAKTO.amberBorder,
  },
  disetujui: {
    label: 'DISETUJUI',
    bg: PRAKTO.greenSoft,
    fg: PRAKTO.green,
    border: PRAKTO.greenBorder,
  },
  ditolak: {
    label: 'DITOLAK',
    bg: PRAKTO.redSoft,
    fg: PRAKTO.red,
    border: PRAKTO.redBorder,
  },
};

const LABEL_AI_KATEGORI: Record<KategoriIzinAI, { text: string; bg: string; fg: string }> = {
  SAKIT_MEDIS: { text: 'Indikasi Medis', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary },
  DARURAT_KELUARGA: { text: 'Darurat Keluarga', bg: PRAKTO.amberSoft, fg: PRAKTO.amber },
  AKADEMIK_DISPENSASI: { text: 'Dispensasi Akademik', bg: PRAKTO.greenSoft, fg: PRAKTO.green },
  KEPERLUAN_PRIBADI: { text: 'Keperluan Pribadi', bg: PRAKTO.track, fg: PRAKTO.sub },
  PERLU_TINJAUAN: { text: 'Perlu Tinjauan', bg: PRAKTO.redSoft, fg: PRAKTO.red },
};

function LeaveRequestCardBase({
  item,
  processing = false,
  onApprove,
  onReject,
}: LeaveRequestCardProps) {
  const st = BADGE_STATUS[item.status];
  const ai = item.klasifikasiAI;
  const aiMeta = ai ? LABEL_AI_KATEGORI[ai.kategori] : null;
  const sediaDiproses = item.status === 'pending';

  const waktuProsesLabel = item.diprosesPada
    ? `${formatTanggalRingkasWib(item.diprosesPada)}, ${formatJamWib(item.diprosesPada)} WIB`
    : null;

  return (
    <View style={[styles.card, sediaDiproses && styles.cardPending]}>
      <View style={[styles.cardTopStrip, sediaDiproses && styles.cardTopStripPending]}>
        <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
          <Text style={[styles.statusText, { color: st.fg }]}>{st.label}</Text>
        </View>
        <Text style={styles.timeMeta}>
          {item.tanggalPengajuan} • {item.waktuPengajuan} WIB
        </Text>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.studentRow}>
          <View style={[styles.avatar, { backgroundColor: warnaAvatar(item.namaPraktikan) }]}>
            <Text style={styles.avatarText}>{inisial(item.namaPraktikan)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.studentName}>{item.namaPraktikan}</Text>
            <Text style={styles.studentMeta}>
              NIM {item.nimPraktikan || '-'} • {item.namaSesi} ({item.kelas})
            </Text>
          </View>
        </View>

        <View style={styles.alasanBox}>
          <Text style={styles.alasanLabel}>ALASAN IZIN</Text>
          <Text style={styles.alasanText}>{item.alasan}</Text>
        </View>

        {ai && aiMeta && (
          <View style={styles.aiBox}>
            <View style={styles.aiHeaderRow}>
              <Text style={styles.aiTitle}>Referensi AI</Text>
              <View style={[styles.aiPill, { backgroundColor: aiMeta.bg }]}>
                <Text style={[styles.aiPillText, { color: aiMeta.fg }]}>{aiMeta.text}</Text>
              </View>
            </View>
            <Text style={styles.aiDesc}>{ai.catatanReferensi}</Text>
            <Text style={styles.aiDisclaimer}>Rekomendasi: {ai.rekomendasi}</Text>
          </View>
        )}

        {sediaDiproses && onApprove && onReject ? (
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => onReject(item)}
              disabled={processing}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btnTolak,
                processing && { opacity: 0.55 },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.btnTolakText}>Tolak</Text>
            </Pressable>
            <Pressable
              onPress={() => onApprove(item)}
              disabled={processing}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btnTerima,
                processing && { opacity: 0.55 },
                pressed && { opacity: 0.9 },
              ]}
            >
              {processing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.btnTerimaText}>Setujui Izin</Text>
                  <Ikon nama="centang" size={15} color="#FFFFFF" />
                </>
              )}
            </Pressable>
          </View>
        ) : (
          <View style={styles.auditBox}>
            <Text style={styles.auditText}>
              Diproses oleh {item.diprosesOleh || 'Asprak'}
              {waktuProsesLabel ? ` • ${waktuProsesLabel}` : ''}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** Kartu presentational pengajuan izin praktikan beserta referensi AI dan audit pemroses (FR-12). */
export const LeaveRequestCard = memo(LeaveRequestCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    overflow: 'hidden',
  },
  cardPending: {
    borderColor: PRAKTO.amberBorder,
  },
  cardTopStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: PRAKTO.track,
    borderBottomWidth: 1,
    borderBottomColor: PRAKTO.border,
  },
  cardTopStripPending: {
    backgroundColor: PRAKTO.amberSoft,
    borderBottomColor: PRAKTO.amberBorder,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  timeMeta: { fontSize: 11, fontFamily: PRAKTO.mono, color: PRAKTO.sub },
  cardBody: { padding: 14, gap: 12 },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  studentName: { fontSize: 15, fontWeight: '800', color: PRAKTO.text },
  studentMeta: { fontSize: 12, color: PRAKTO.sub, marginTop: 1 },
  alasanBox: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 4,
  },
  alasanLabel: { fontSize: 10, fontWeight: '800', color: PRAKTO.muted, letterSpacing: 0.6 },
  alasanText: { fontSize: 13.5, color: PRAKTO.text, lineHeight: 20 },
  aiBox: {
    backgroundColor: PRAKTO.track,
    borderRadius: 12,
    padding: 11,
    gap: 5,
  },
  aiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aiTitle: { fontSize: 11.5, fontWeight: '800', color: PRAKTO.text },
  aiPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  aiPillText: { fontSize: 10.5, fontWeight: '800' },
  aiDesc: { fontSize: 12, color: PRAKTO.sub, lineHeight: 17 },
  aiDisclaimer: { fontSize: 11.5, fontWeight: '700', color: PRAKTO.primary },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  btnTolak: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRAKTO.redSoft,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
    borderRadius: 12,
    paddingVertical: 11,
  },
  btnTolakText: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.red },
  btnTerima: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: PRAKTO.primary,
    borderRadius: 12,
    paddingVertical: 11,
  },
  btnTerimaText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  auditBox: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  auditText: {
    fontSize: 11.5,
    fontFamily: PRAKTO.mono,
    color: PRAKTO.sub,
  },
});
