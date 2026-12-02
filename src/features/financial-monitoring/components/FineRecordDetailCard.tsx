import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { FineStatusBadge } from '../../../components/FineStatusBadge';
import { Ikon } from '../../../components/Ikon';
import { inisial } from '../../../constants/format';
import { warnaAvatar } from '../../../constants/warna';
import type { FineRecordDetailItem } from '../types';
import { formatRupiah } from '../utils/financialUtils';

export interface FineRecordDetailCardProps {
  item: FineRecordDetailItem;
}

function FineRecordDetailCardBase({ item }: FineRecordDetailCardProps) {
  const bgAvatar = warnaAvatar(item.praktikanId || item.namaPraktikan);
  const sudahLunas = item.status === 'LUNAS';
  const dibebaskan = item.status === 'DIBEBASKAN';

  return (
    <View style={[styles.card, sudahLunas && styles.cardSettled]}>
      {/* Header: Siapa yang Terkena Denda + Nominal & Status */}
      <View style={styles.headerRow}>
        <View style={[styles.avatar, { backgroundColor: bgAvatar }]}>
          <Text style={styles.avatarText}>
            {inisial(item.namaPraktikan || 'P')}
          </Text>
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.namaPraktikan} numberOfLines={1}>
            {item.namaPraktikan}
          </Text>
          <Text style={styles.nimText} numberOfLines={1}>
            NIM: {item.nimPraktikan}
          </Text>
        </View>

        <View style={styles.rightCol}>
          <Text
            style={[
              styles.nominalText,
              dibebaskan && styles.nominalWaived,
              sudahLunas && { color: PRAKTO.green },
            ]}
          >
            {formatRupiah(item.nominal)}
          </Text>
          <FineStatusBadge status={item.status} />
        </View>
      </View>

      {/* Detail Pada Laboratorium Apa, Sesi Apa, & Kapan Terjadi */}
      <View style={styles.detailBox}>
        {/* 1. Pada Laboratorium Apa */}
        <View style={styles.detailRow}>
          <View style={styles.iconWrap}>
            <Ikon nama="lab" size={14} color={PRAKTO.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>LABORATORIUM</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {item.namaLaboratorium}
            </Text>
            <Text style={styles.detailSub} numberOfLines={1}>
              {item.detailLokasiLab}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* 2. Pada Praktikum / Sesi & Jadwal Kapan */}
        <View style={styles.detailRow}>
          <View style={styles.iconWrap}>
            <Ikon nama="jadwal" size={14} color={PRAKTO.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>SESI & JADWAL PELAKSANAAN</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {item.namaSesi} • Kelas {item.kelas}
            </Text>
            <Text style={styles.detailSub} numberOfLines={1}>
              {item.jadwalSesiWib}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* 3. Rincian Keterlambatan & Waktu Tercatat */}
        <View style={styles.detailRow}>
          <View style={styles.iconWrap}>
            <Ikon nama="jam" size={14} color={PRAKTO.amber} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>KETERLAMBATAN</Text>
            <Text style={styles.detailValue} numberOfLines={2}>
              Terlambat {item.menitKeterlambatan} menit
            </Text>
            <Text style={styles.detailSub} numberOfLines={1}>
              Tercatat: {item.waktuTercatatWib}
            </Text>
          </View>
        </View>
      </View>

      {/* Footer Kontekstual Berdasarkan Status Pembayaran / Pembebasan */}
      {sudahLunas ? (
        <View style={styles.settledFooter}>
          <Ikon nama="perisai" size={14} color={PRAKTO.green} />
          <View style={{ flex: 1 }}>
            <Text style={styles.settledTitle} numberOfLines={1}>
              Pembayaran Terverifikasi • {item.metodePembayaranLabel ?? 'Midtrans'}
            </Text>
            <Text style={styles.settledSub} numberOfLines={1}>
              {item.waktuBayarWib ? `Lunas ${item.waktuBayarWib}` : 'Status LUNAS'}
              {item.orderIdMidtrans ? ` • ${item.orderIdMidtrans}` : ''}
            </Text>
          </View>
        </View>
      ) : dibebaskan ? (
        <View style={styles.waivedFooter}>
          <Ikon nama="catatan" size={14} color={PRAKTO.sub} />
          <Text style={styles.waivedText} numberOfLines={2}>
            {item.alasanPembebasan ?? 'Dibebaskan karena izin praktikum disetujui Asprak.'}
          </Text>
        </View>
      ) : item.status === 'PENDING' ? (
        <View style={styles.pendingFooter}>
          <Ikon nama="pembayaran" size={14} color={PRAKTO.amber} />
          <Text style={styles.pendingText} numberOfLines={1}>
            Menunggu penyelesaian pembayaran Midtrans
            {item.orderIdMidtrans ? ` (${item.orderIdMidtrans})` : ''}
          </Text>
        </View>
      ) : item.status === 'FAILED' ? (
        <View style={styles.failedFooter}>
          <Ikon nama="peringatan" size={14} color={PRAKTO.red} />
          <Text style={styles.failedText} numberOfLines={1}>
            Transaksi pembayaran sebelumnya gagal atau kedaluwarsa
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Kartu detail catatan denda (praktikan, sesi/waktu, dan laboratorium) untuk FlatList Aslab. */
export const FineRecordDetailCard = memo(FineRecordDetailCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 11,
  },
  cardSettled: {
    borderColor: PRAKTO.greenBorder,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  namaPraktikan: {
    fontSize: 15,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  nimText: {
    fontSize: 12,
    fontFamily: PRAKTO.mono,
    color: PRAKTO.sub,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  nominalText: {
    fontSize: 16,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  nominalWaived: {
    textDecorationLine: 'line-through',
    color: PRAKTO.muted,
  },
  detailBox: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    padding: 11,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  detailLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: PRAKTO.muted,
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: PRAKTO.text,
    marginTop: 1,
  },
  detailSub: {
    fontSize: 11.5,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: PRAKTO.border,
  },
  settledFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.greenSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  settledTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: PRAKTO.green,
  },
  settledSub: {
    fontSize: 11,
    color: PRAKTO.green,
    marginTop: 1,
  },
  waivedFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.track,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  waivedText: {
    flex: 1,
    fontSize: 11.5,
    color: PRAKTO.sub,
    lineHeight: 16,
  },
  pendingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.amberSoft,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  pendingText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: PRAKTO.amber,
  },
  failedFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.redSoft,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  failedText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: PRAKTO.red,
  },
});
