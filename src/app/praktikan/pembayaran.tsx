import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../components/AuthShell';
import { Ikon } from '../../components/Ikon';
import {
  useRiwayatPembayaranPraktikan,
  useTagihanPraktikan,
} from '../../constants/dendaStore';
import type { StatusTagihanDenda } from '../../constants/types';
import { useCurrentUser } from '../../hooks/use-current-user';

type FilterBayar = 'semua' | 'BELUM_DIBAYAR' | 'PENDING' | 'LUNAS' | 'FAILED';

function pillStatus(status: StatusTagihanDenda) {
  if (status === 'LUNAS') {
    return { label: 'LUNAS', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary };
  }
  if (status === 'DIBEBASKAN') {
    return { label: 'DIBEBASKAN (IZIN)', bg: 'rgba(124, 58, 237, 0.12)', fg: '#6D28D9' };
  }
  if (status === 'PENDING') {
    return { label: 'PENDING', bg: PRAKTO.amberSoft, fg: PRAKTO.amber };
  }
  if (status === 'FAILED') {
    return { label: 'GAGAL', bg: PRAKTO.redSoft, fg: PRAKTO.red };
  }
  return { label: 'BELUM DIBAYAR', bg: PRAKTO.redSoft, fg: PRAKTO.red };
}

function formatWaktu(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** FR-17 & FR-18: Halaman Riwayat Pembayaran & Tagihan Denda Persisten Praktikan. */
export default function RiwayatPembayaranPraktikanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const praktikan = useCurrentUser('praktikan');
  const daftarTagihan = useTagihanPraktikan(praktikan.id);
  const daftarTransaksi = useRiwayatPembayaranPraktikan(praktikan.id);

  const [filter, setFilter] = useState<FilterBayar>('semua');

  const ringkasan = useMemo(() => {
    let totalLunas = 0;
    let totalTunggakan = 0;
    let pendingCount = 0;

    for (const t of daftarTagihan) {
      if (t.status === 'LUNAS') totalLunas += t.nominal;
      if (t.status === 'BELUM_DIBAYAR' || t.status === 'FAILED') totalTunggakan += t.nominal;
      if (t.status === 'PENDING') pendingCount += 1;
    }
    return { totalLunas, totalTunggakan, pendingCount };
  }, [daftarTagihan]);

  const tagihanFiltered = useMemo(() => {
    const urut = [...daftarTagihan].sort((a, b) =>
      (b.updatedAtIso || b.createdAtIso).localeCompare(a.updatedAtIso || a.createdAtIso)
    );
    if (filter === 'semua') return urut;
    return urut.filter((t) => t.status === filter);
  }, [daftarTagihan, filter]);

  const transaksiFiltered = useMemo(() => {
    if (filter === 'semua' || filter === 'BELUM_DIBAYAR') return daftarTransaksi;
    return daftarTransaksi.filter((tx) => tx.status === filter);
  }, [daftarTransaksi, filter]);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 36 },
      ]}
    >
      <View style={styles.inner}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.backBtn}>
            <Ikon nama="kembali" size={18} color={PRAKTO.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Riwayat Pembayaran</Text>
            <Text style={styles.pageSub}>Tagihan denda & transaksi Midtrans Sandbox</Text>
          </View>
        </View>

        {/* Emerald Summary Card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroBadge}>RINGKASAN PEMBAYARAN</Text>
          <View style={styles.heroGrid}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>Belum Dibayar</Text>
              <Text style={styles.heroVal}>
                Rp {ringkasan.totalTunggakan.toLocaleString('id-ID')}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>Sudah Lunas</Text>
              <Text style={styles.heroVal}>
                Rp {ringkasan.totalLunas.toLocaleString('id-ID')}
              </Text>
            </View>
          </View>
          <Text style={styles.heroFoot}>
            {daftarTagihan.length} total tagihan • {ringkasan.pendingCount} transaksi pending • {daftarTransaksi.length} log Midtrans
          </Text>
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'semua', label: 'Semua' },
              { key: 'BELUM_DIBAYAR', label: 'Belum Bayar' },
              { key: 'PENDING', label: 'Pending' },
              { key: 'LUNAS', label: 'Lunas' },
              { key: 'FAILED', label: 'Gagal' },
            ] as const
          ).map((f) => {
            const aktif = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.chip, aktif && styles.chipActive]}
              >
                <Text style={[styles.chipText, aktif && styles.chipTextActive]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Daftar Tagihan Denda */}
        <Text style={styles.sectionTitle}>Daftar Tagihan Denda</Text>
        {tagihanFiltered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Tidak ada tagihan pada filter ini</Text>
            <Text style={styles.emptySub}>
              Riwayat tagihan denda tetap tersimpan persisten di Firestore.
            </Text>
          </View>
        ) : (
          tagihanFiltered.map((t) => {
            const p = pillStatus(t.status);
            const bisaAksi =
              t.status === 'BELUM_DIBAYAR' || t.status === 'PENDING' || t.status === 'FAILED';
            const labelAksi =
              t.status === 'PENDING'
                ? 'Lanjutkan / Cek Status'
                : t.status === 'FAILED'
                ? 'Bayar Ulang'
                : 'Bayar Sekarang';

            return (
              <View key={t.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={[styles.pill, { backgroundColor: p.bg }]}>
                    <Text style={[styles.pillText, { color: p.fg }]}>{p.label}</Text>
                  </View>
                  <Text style={styles.monoMeta}>{t.tanggalTagihan}</Text>
                </View>

                <View style={styles.titleRow}>
                  <Text style={[styles.cardTitle, { flex: 1 }]}>{t.namaSesi}</Text>
                  <Text style={styles.nominal}>Rp {t.nominal.toLocaleString('id-ID')}</Text>
                </View>

                <Text style={styles.cardSub}>
                  {t.kelas} • Terlambat {t.menitKeterlambatan} menit
                </Text>

                {(t.dibayarPada || t.metodePembayaran || t.orderIdMidtrans) && (
                  <Text style={styles.txInfoMono}>
                    {t.orderIdMidtrans ? `Order ${t.orderIdMidtrans}` : ''}
                    {t.metodePembayaran ? ` • ${t.metodePembayaran.toUpperCase()}` : ''}
                    {t.dibayarPada ? ` • Lunas ${formatWaktu(t.dibayarPada)}` : ''}
                  </Text>
                )}

                {bisaAksi && (
                  <Pressable
                    onPress={() => router.push(`/praktikan/bayar/${t.id}` as never)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.9 }]}
                  >
                    <Text style={styles.payBtnText}>{labelAksi}</Text>
                    <Ikon nama="panahKanan" size={14} color="#FFFFFF" />
                  </Pressable>
                )}
              </View>
            );
          })
        )}

        {/* Log Transaksi Midtrans */}
        <Text style={styles.sectionTitle}>Log Transaksi Midtrans</Text>
        {transaksiFiltered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Belum ada transaksi Midtrans</Text>
            <Text style={styles.emptySub}>
              Setiap transaksi yang dibuat lewat Midtrans akan tercatat di sini beserta status dan waktunya.
            </Text>
          </View>
        ) : (
          transaksiFiltered.map((tx) => {
            const p = pillStatus(tx.status);
            return (
              <Pressable
                key={tx.id}
                onPress={() => router.push(`/praktikan/bayar/${tx.tagihanId}` as never)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.88 }]}
              >
                <View style={styles.cardTop}>
                  <View style={[styles.pill, { backgroundColor: p.bg }]}>
                    <Text style={[styles.pillText, { color: p.fg }]}>{p.label}</Text>
                  </View>
                  <Text style={styles.monoMeta}>
                    {formatWaktu(tx.dibayarPada || tx.waktuTransaksiIso)}
                  </Text>
                </View>

                <View style={styles.titleRow}>
                  <Text style={[styles.cardTitle, { flex: 1 }]}>{tx.namaSesi}</Text>
                  <Text style={styles.nominal}>Rp {tx.nominal.toLocaleString('id-ID')}</Text>
                </View>

                <Text style={styles.txInfoMono}>
                  {tx.orderIdMidtrans} • Tagihan {tx.tanggalTagihan || '-'}
                  {tx.metodePembayaran ? ` • ${tx.metodePembayaran.toUpperCase()}` : ''}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { fontSize: 20, fontWeight: '800', color: PRAKTO.text },
  pageSub: { fontSize: 12.5, color: PRAKTO.sub },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  heroBadge: { fontSize: 10.5, fontWeight: '800', color: '#A7F3D0', letterSpacing: 0.6 },
  heroGrid: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroDivider: { width: 1, height: 34, backgroundColor: 'rgba(255,255,255,0.22)' },
  heroLabel: { fontSize: 12, color: '#D1FAE5' },
  heroVal: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  heroFoot: { fontSize: 12, color: '#D1FAE5' },
  filterRow: { gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  chipActive: { backgroundColor: PRAKTO.primary, borderColor: PRAKTO.primary },
  chipText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.sub },
  chipTextActive: { color: '#FFFFFF' },
  sectionTitle: { fontSize: 16.5, fontWeight: '800', color: PRAKTO.text, marginTop: 2 },
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 6,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.3 },
  monoMeta: { fontSize: 11.5, color: PRAKTO.sub, fontFamily: PRAKTO.mono },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: PRAKTO.text },
  nominal: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.text, fontFamily: PRAKTO.mono },
  cardSub: { fontSize: 12.5, color: PRAKTO.sub },
  txInfoMono: { fontSize: 11.5, color: PRAKTO.sub, fontFamily: PRAKTO.mono, marginTop: 2 },
  payBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: PRAKTO.primary,
    borderRadius: 12,
    paddingVertical: 11,
  },
  payBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.text },
  emptySub: { fontSize: 12.5, color: PRAKTO.sub, textAlign: 'center', lineHeight: 18 },
});
