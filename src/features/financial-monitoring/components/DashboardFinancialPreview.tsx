import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { Ikon } from '../../../components/Ikon';
import { ErrorState, LoadingState } from '../../../components/StateView';
import { StatCard } from '../../../components/StatCard';
import { useVerifiedFines } from '../hooks/useVerifiedFines';
import { formatRupiahRingkas } from '../utils/financialUtils';
import { VerifiedFineCard } from './VerifiedFineCard';

const RUTE_KELOLA_DENDA = '/aslab/(tabs)/kelola?tab=denda';

/**
 * Seksi ringkasan keuangan denda terverifikasi pada Dashboard Aslab (FR-10),
 * dengan pintasan menuju panel Kelola -> Denda untuk melihat detail catatan denda per praktikan & laboratorium.
 */
export function DashboardFinancialPreview() {
  const router = useRouter();
  const { riwayat, ringkasan, loading, error, muatUlang } = useVerifiedFines();

  const cuplikanTerbaru = riwayat.slice(0, 2);
  const bukaKelolaDenda = () => router.push(RUTE_KELOLA_DENDA as never);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Keuangan Denda Terverifikasi</Text>
          <Text style={styles.sub}>
            Ringkasan penerimaan denda lunas • detail catatan di Kelola → Denda
          </Text>
        </View>

        <Pressable
          onPress={bukaKelolaDenda}
          accessibilityRole="button"
          style={({ pressed }) => [styles.detailBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.detailBtnText}>Kelola Denda</Text>
          <Ikon nama="panahKanan" size={13} color={PRAKTO.primary} />
        </Pressable>
      </View>

      {/* Kartu Ringkasan Keuangan Terverifikasi */}
      <View style={styles.statsRow}>
        <StatCard
          label="Total Denda Lunas"
          value={
            loading ? '—' : formatRupiahRingkas(ringkasan.totalNominalKeseluruhan)
          }
          subtitle={
            loading
              ? 'Memuat data terverifikasi...'
              : `${ringkasan.jumlahTransaksiKeseluruhan} pembayaran terverifikasi`
          }
          icon="perisai"
          tone="emerald"
          onPress={bukaKelolaDenda}
        />

        <StatCard
          label="Bulan Ini (WIB)"
          value={
            loading ? '—' : formatRupiahRingkas(ringkasan.nominalBulanIniWib)
          }
          subtitle={
            loading
              ? 'Memeriksa periode...'
              : `Hari ini: ${formatRupiahRingkas(ringkasan.nominalHariIniWib)}`
          }
          icon="pembayaran"
          tone={ringkasan.nominalBulanIniWib > 0 ? 'green' : 'default'}
          onPress={bukaKelolaDenda}
        />
      </View>

      {/* Cuplikan Transaksi Terverifikasi Terbaru */}
      {error ? (
        <View style={styles.stateBox}>
          <ErrorState pesan={error} onCoba={muatUlang} />
        </View>
      ) : loading ? (
        <View style={styles.stateBox}>
          <LoadingState teks="Memuat pembayaran denda terverifikasi..." />
        </View>
      ) : cuplikanTerbaru.length === 0 ? (
        <View style={styles.stateBox}>
          <EmptyState
            ikon="pembayaran"
            judul="Belum ada pembayaran denda terverifikasi"
            deskripsi="Ketuk Kelola Denda untuk melihat seluruh catatan denda praktikan berdasarkan status dan laboratorium."
          />
        </View>
      ) : (
        <View style={styles.list}>
          {cuplikanTerbaru.map((item) => (
            <VerifiedFineCard key={item.id} item={item} compact />
          ))}

          <Pressable
            onPress={bukaKelolaDenda}
            accessibilityRole="button"
            style={({ pressed }) => [styles.openAllBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.openAllText}>
              Buka Catatan Denda Lengkap di Kelola
            </Text>
            <Ikon nama="panahKanan" size={14} color={PRAKTO.primary} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  sub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 2,
  },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  detailBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stateBox: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  list: {
    gap: 10,
  },
  openAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  openAllText: {
    fontSize: 13,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
});
