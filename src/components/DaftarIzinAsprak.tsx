import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from './AuthShell';
import { Button } from './Button';
import { ConfirmModal } from './ConfirmModal';
import { Ikon } from './Ikon';
import { inisial } from '../constants/format';
import { prosesKeputusanIzin, useDaftarIzinAsprak } from '../constants/izinStore';
import { KategoriIzinAI, PengajuanIzin, StatusIzin } from '../constants/types';
import { warnaAvatar } from '../constants/warna';
import { useCurrentUser } from '../hooks/use-current-user';

interface DaftarIzinAsprakProps {
  sesiId?: string;
}

const BADGE_STATUS: Record<StatusIzin, { label: string; bg: string; fg: string; border: string }> = {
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

export function DaftarIzinAsprak({ sesiId }: DaftarIzinAsprakProps) {
  const user = useCurrentUser('asprak');
  const daftarIzin = useDaftarIzinAsprak(sesiId, 'asprak');

  const [konfirmasi, setKonfirmasi] = useState<{
    izin: PengajuanIzin;
    keputusan: 'disetujui' | 'ditolak';
  } | null>(null);
  const [memprosesId, setMemprosesId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!konfirmasi) return;
    const { izin, keputusan } = konfirmasi;
    setKonfirmasi(null);
    setMemprosesId(izin.id);
    setErrorMsg(null);
    try {
      const hasil = await prosesKeputusanIzin({
        izinId: izin.id,
        keputusan,
        asprak: user,
      });
      if (!hasil.ok) {
        setErrorMsg(hasil.error ?? 'Gagal memproses pengajuan izin.');
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Gagal memproses pengajuan izin.');
    } finally {
      setMemprosesId(null);
    }
  };

  if (daftarIzin.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <View style={styles.emptyIconWrap}>
          <Ikon nama="kosong" size={24} color={PRAKTO.muted} />
        </View>
        <Text style={styles.emptyTitle}>Belum ada pengajuan izin</Text>
        <Text style={styles.emptyText}>
          Pengajuan izin praktikan untuk sesi ini akan tampil di sini beserta klasifikasi AI sebagai referensi.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {!!errorMsg && (
        <View style={styles.errBox}>
          <Ikon nama="peringatan" size={16} color={PRAKTO.red} />
          <Text style={styles.errText}>{errorMsg}</Text>
        </View>
      )}

      {daftarIzin.map((item) => {
        const st = BADGE_STATUS[item.status];
        const ai = item.klasifikasiAI;
        const aiMeta = ai ? LABEL_AI_KATEGORI[ai.kategori] : null;
        const sediaDiproses = item.status === 'pending';
        const sedangLoading = memprosesId === item.id;

        return (
          <View
            key={item.id}
            style={[styles.card, sediaDiproses && styles.cardPending]}
          >
            {/* Cream / Header Strip */}
            <View style={[styles.cardTopStrip, sediaDiproses && styles.cardTopStripPending]}>
              <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
                <Text style={[styles.statusText, { color: st.fg }]}>{st.label}</Text>
              </View>
              <Text style={styles.timeMeta}>
                {item.tanggalPengajuan} • {item.waktuPengajuan} WIB
              </Text>
            </View>

            <View style={styles.cardBody}>
              {/* Mahasiswa row */}
              <View style={styles.studentRow}>
                <View style={[styles.avatar, { backgroundColor: warnaAvatar(item.namaPraktikan) }]}>
                  <Text style={styles.avatarText}>{inisial(item.namaPraktikan)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName}>{item.namaPraktikan}</Text>
                  <Text style={styles.studentMeta}>
                    NIM {item.nimPraktikan} • {item.namaSesi} ({item.kelas})
                  </Text>
                </View>
              </View>

              {/* Alasan */}
              <View style={styles.alasanBox}>
                <Text style={styles.alasanLabel}>ALASAN IZIN</Text>
                <Text style={styles.alasanText}>{item.alasan}</Text>
              </View>

              {/* Klasifikasi AI Referensi */}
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

              {/* Aksi Asprak */}
              {sediaDiproses ? (
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => setKonfirmasi({ izin: item, keputusan: 'ditolak' })}
                    disabled={sedangLoading}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.btnTolak,
                      sedangLoading && { opacity: 0.55 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text style={styles.btnTolakText}>Tolak</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setKonfirmasi({ izin: item, keputusan: 'disetujui' })}
                    disabled={sedangLoading}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.btnTerima,
                      sedangLoading && { opacity: 0.55 },
                      pressed && { opacity: 0.9 },
                    ]}
                  >
                    {sedangLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.btnTerimaText}>Terima Izin</Text>
                        <Ikon nama="centang" size={15} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.processedFoot}>
                  Diproses oleh {item.diprosesOleh || 'Asprak'}
                </Text>
              )}
            </View>
          </View>
        );
      })}

      <ConfirmModal
        visible={!!konfirmasi}
        onClose={() => setKonfirmasi(null)}
        ikon={konfirmasi?.keputusan === 'disetujui' ? 'centang' : 'peringatan'}
        tone={konfirmasi?.keputusan === 'ditolak' ? 'danger' : 'success'}
        title={
          konfirmasi?.keputusan === 'disetujui'
            ? 'Setujui Pengajuan Izin?'
            : 'Tolak Pengajuan Izin?'
        }
        message={
          konfirmasi
            ? konfirmasi.keputusan === 'disetujui'
              ? `Izinkan ${konfirmasi.izin.namaPraktikan} tidak menghadiri sesi ${konfirmasi.izin.namaSesi} (${konfirmasi.izin.kelas}) tanpa denda keterlambatan.`
              : `Tolak permohonan izin dari ${konfirmasi.izin.namaPraktikan}? Mahasiswa tetap wajib presensi atau berstatus tidak hadir.`
            : ''
        }
        actions={
          <>
            <Button
              label={konfirmasi?.keputusan === 'disetujui' ? 'Ya, Terima Izin' : 'Ya, Tolak'}
              variant={konfirmasi?.keputusan === 'ditolak' ? 'danger' : 'success'}
              onPress={handleConfirm}
            />
            <Button label="Batal" variant="ghost" onPress={() => setKonfirmasi(null)} />
          </>
        }
        theme="light"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.redSoft,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
    borderRadius: 12,
    padding: 12,
  },
  errText: { flex: 1, fontSize: 12.5, color: PRAKTO.red, fontWeight: '600' },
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
  aiHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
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
  processedFoot: {
    fontSize: 11.5,
    fontFamily: PRAKTO.mono,
    color: PRAKTO.muted,
    textAlign: 'right',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 8,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  emptyIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRAKTO.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: PRAKTO.text },
  emptyText: { fontSize: 12.5, color: PRAKTO.sub, textAlign: 'center', lineHeight: 18 },
});
