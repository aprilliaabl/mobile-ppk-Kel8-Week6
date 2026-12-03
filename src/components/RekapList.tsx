import { View, Text, StyleSheet } from 'react-native';
import { BarisRekap, type StatusTagihanDenda, type TagihanDenda } from '../constants/types';
import { inisial } from '../constants/format';
import { PRAKTO } from './AuthShell';
import { Ikon } from './Ikon';
import { warnaAvatar } from '../constants/warna';

function labelDenda(status: StatusTagihanDenda): { text: string; bg: string; fg: string; border: string } {
  switch (status) {
    case 'LUNAS':
      return { text: 'DENDA LUNAS', bg: PRAKTO.greenSoft, fg: PRAKTO.green, border: PRAKTO.greenBorder };
    case 'DIBEBASKAN':
      return { text: 'DIBEBASKAN', bg: PRAKTO.track, fg: PRAKTO.sub, border: PRAKTO.border };
    case 'PENDING':
      return { text: 'MENUNGGU BAYAR', bg: PRAKTO.amberSoft, fg: PRAKTO.amber, border: PRAKTO.amberBorder };
    case 'FAILED':
      return { text: 'PEMBAYARAN GAGAL', bg: PRAKTO.redSoft, fg: PRAKTO.red, border: PRAKTO.redBorder };
    default:
      return { text: 'BELUM BAYAR', bg: PRAKTO.redSoft, fg: PRAKTO.red, border: PRAKTO.redBorder };
  }
}

export function RekapList({
  data,
  dendaMap,
}: {
  data: BarisRekap[];
  dendaMap?: Record<string, TagihanDenda>;
}) {
  if (data.length === 0) {
    return (
      <View style={styles.kosong}>
        <View style={styles.kosongIcon}>
          <Ikon nama="kosong" size={24} color={PRAKTO.muted} />
        </View>
        <Text style={styles.kosongJudul}>Belum ada kehadiran</Text>
        <Text style={styles.kosongTeks}>Data mahasiswa yang sudah presensi pada sesi ini akan muncul di sini.</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {data.map((r) => {
        const terlambat = r.status === 'TERLAMBAT';
        const denda = r.tagihanDendaId
          ? dendaMap?.[r.tagihanDendaId] ?? dendaMap?.[r.id]
          : dendaMap?.[r.id];
        const dendaInfo = denda ? labelDenda(denda.status) : null;

        return (
          <View key={r.id} style={styles.card}>
            <View style={[styles.avatar, { backgroundColor: warnaAvatar(r.nama) }]}>
              <Text style={styles.avatarTeks}>{inisial(r.nama)}</Text>
            </View>
            <View style={styles.info}>
              <Text style={styles.nama} numberOfLines={1}>{r.nama}</Text>
              <Text style={styles.meta}>
                NIM {r.nim} • {r.waktu} WIB
              </Text>
              {denda && dendaInfo && (
                <View style={styles.dendaRow}>
                  <View style={[styles.dendaPill, { backgroundColor: dendaInfo.bg, borderColor: dendaInfo.border }]}>
                    <Text style={[styles.dendaTeks, { color: dendaInfo.fg }]}>
                      {dendaInfo.text} • Rp{denda.nominal.toLocaleString('id-ID')}
                    </Text>
                  </View>
                </View>
              )}
            </View>
            <View
              style={[
                styles.statusPill,
                terlambat ? styles.pillLambat : styles.pillTepat,
              ]}
            >
              <Text style={[styles.statusTeks, { color: terlambat ? PRAKTO.amber : PRAKTO.green }]}>
                {terlambat
                  ? r.menitKeterlambatan
                    ? `+${r.menitKeterlambatan} MNT`
                    : 'TERLAMBAT'
                  : 'TEPAT WAKTU'}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTeks: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  info: { flex: 1, gap: 3 },
  nama: { fontSize: 14.5, fontWeight: '700', color: PRAKTO.text },
  meta: {
    fontSize: 11.5,
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
  },
  dendaRow: { flexDirection: 'row', marginTop: 3 },
  dendaPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  dendaTeks: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillTepat: {
    backgroundColor: PRAKTO.greenSoft,
    borderColor: PRAKTO.greenBorder,
  },
  pillLambat: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
  },
  statusTeks: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.3 },
  kosong: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 8,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  kosongIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRAKTO.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kosongJudul: { fontSize: 14, fontWeight: '700', color: PRAKTO.text },
  kosongTeks: { fontSize: 12.5, color: PRAKTO.sub, textAlign: 'center', lineHeight: 18 },
});
