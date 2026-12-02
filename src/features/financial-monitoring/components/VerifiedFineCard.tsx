import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import type { VerifiedFineItem } from '../types';
import { formatRupiah } from '../utils/financialUtils';

export interface VerifiedFineCardProps {
  item: VerifiedFineItem;
  compact?: boolean;
}

function VerifiedFineCardBase({ item, compact = false }: VerifiedFineCardProps) {
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      {/* Baris Status Terverifikasi & Nominal Rupiah */}
      <View style={styles.topRow}>
        <View style={styles.verifiedPill}>
          <Ikon nama="perisai" size={13} color={PRAKTO.green} />
          <Text style={styles.verifiedText}>TERVERIFIKASI • LUNAS</Text>
        </View>
        <Text style={styles.nominalText}>{formatRupiah(item.nominal)}</Text>
      </View>

      {/* Informasi Praktikan & Sesi Praktikum */}
      <View style={styles.mainBlock}>
        <Text style={styles.namaPraktikan} numberOfLines={1}>
          {item.namaPraktikan}
        </Text>
        <Text style={styles.metaSesi} numberOfLines={1}>
          {item.namaSesi} • Kelas {item.kelas}
        </Text>
      </View>

      {/* Detail Pembayaran Midtrans & Waktu Verifikasi WIB */}
      <View style={styles.metaBox}>
        <View style={styles.metaRow}>
          <Ikon nama="pembayaran" size={14} color={PRAKTO.primary} />
          <Text style={styles.metaPrimary} numberOfLines={1}>
            {item.metodePembayaranLabel}
          </Text>
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.metaMono} numberOfLines={1}>
            {item.orderIdMidtrans}
          </Text>
        </View>

        {!compact && (
          <View style={styles.metaRow}>
            <Ikon nama="jam" size={14} color={PRAKTO.sub} />
            <Text style={styles.metaSecondary} numberOfLines={1}>
              Diverifikasi: {item.tanggalVerifikasiWib} • {item.jamVerifikasiWib}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** Kartu presentational item pembayaran denda terverifikasi untuk FlatList (FR-10). */
export const VerifiedFineCard = memo(VerifiedFineCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 10,
  },
  cardCompact: {
    padding: 13,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PRAKTO.greenSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '800',
    color: PRAKTO.green,
    letterSpacing: 0.4,
  },
  nominalText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: PRAKTO.primary,
    letterSpacing: -0.2,
  },
  mainBlock: {
    gap: 2,
  },
  namaPraktikan: {
    fontSize: 15,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  metaSesi: {
    fontSize: 12.5,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  metaBox: {
    backgroundColor: PRAKTO.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaPrimary: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.text,
  },
  metaDot: {
    fontSize: 12,
    color: PRAKTO.muted,
  },
  metaMono: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: PRAKTO.mono,
    color: PRAKTO.sub,
  },
  metaSecondary: {
    flex: 1,
    fontSize: 12,
    color: PRAKTO.sub,
  },
});
