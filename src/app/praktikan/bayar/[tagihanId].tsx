import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import {
  useRiwayatPembayaranPraktikan,
  useTagihanPraktikan,
} from '../../../constants/dendaStore';
import type { StatusTagihanDenda } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';
import {
  buatTransaksiMidtrans,
  isPaymentBackendConfigured,
  sinkronStatusPembayaran,
} from '../../../services/paymentService';

const FINISH_CALLBACK_URL = 'https://prakto-payment-finish.invalid/done';
const SIMULATOR_SANDBOX_URL = 'https://simulator.sandbox.midtrans.com';

function infoStatus(status: StatusTagihanDenda) {
  if (status === 'LUNAS') {
    return { label: 'LUNAS', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary, border: PRAKTO.greenBorder };
  }
  if (status === 'DIBEBASKAN') {
    return {
      label: 'DIBEBASKAN (IZIN)',
      bg: 'rgba(124, 58, 237, 0.12)',
      fg: '#6D28D9',
      border: 'rgba(124, 58, 237, 0.28)',
    };
  }
  if (status === 'PENDING') {
    return { label: 'MENUNGGU PEMBAYARAN', bg: PRAKTO.amberSoft, fg: PRAKTO.amber, border: PRAKTO.amberBorder };
  }
  if (status === 'FAILED') {
    return { label: 'PEMBAYARAN GAGAL', bg: PRAKTO.redSoft, fg: PRAKTO.red, border: PRAKTO.redBorder };
  }
  return { label: 'BELUM DIBAYAR', bg: PRAKTO.redSoft, fg: PRAKTO.red, border: PRAKTO.redBorder };
}

function formatWaktuIso(iso?: string): string {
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

/** FR-17 & FR-18: Halaman Checkout Midtrans Sandbox, Simulator Shortcut, & Bukti Pembayaran Berhasil. */
export default function BayarDendaScreen() {
  const { tagihanId } = useLocalSearchParams<{ tagihanId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const praktikan = useCurrentUser('praktikan');
  const daftarTagihan = useTagihanPraktikan(praktikan.id);
  const semuaRiwayat = useRiwayatPembayaranPraktikan(praktikan.id);

  const tagihan = useMemo(
    () => daftarTagihan.find((t) => t.id === tagihanId),
    [daftarTagihan, tagihanId]
  );

  const riwayatTagihanIni = useMemo(
    () => semuaRiwayat.filter((r) => r.tagihanId === tagihanId),
    [semuaRiwayat, tagihanId]
  );

  const [snapUrlAktif, setSnapUrlAktif] = useState<string | null>(null);
  const [memuatSnap, setMemuatSnap] = useState(false);
  const [memverifikasi, setMemverifikasi] = useState(false);
  const [pesanInfo, setPesanInfo] = useState<{ tipe: 'ok' | 'err'; teks: string } | null>(null);

  const backendSiap = isPaymentBackendConfigured();

  const cekStatusServer = async () => {
    if (!tagihan) return;
    setMemverifikasi(true);
    setPesanInfo(null);
    try {
      const hasil = await sinkronStatusPembayaran(tagihan.id);
      if (!hasil.ok) {
        setPesanInfo({ tipe: 'err', teks: hasil.error ?? 'Gagal memeriksa status ke server.' });
        return;
      }

      if (hasil.status === 'LUNAS') {
        setSnapUrlAktif(null);
        setPesanInfo({
          tipe: 'ok',
          teks: 'Pembayaran terverifikasi LUNAS oleh Midtrans & backend.',
        });
      } else if (hasil.status === 'FAILED') {
        setSnapUrlAktif(null);
        setPesanInfo({
          tipe: 'err',
          teks: 'Transaksi gagal atau kedaluwarsa. Anda dapat membuat transaksi pembayaran baru.',
        });
      } else {
        setPesanInfo({
          tipe: 'ok',
          teks: 'Status masih MENUNGGU PEMBAYARAN. Selesaikan pembayaran di Midtrans lalu cek kembali.',
        });
      }
    } finally {
      setMemverifikasi(false);
    }
  };

  const bukaHalamanMidtrans = async (url: string) => {
    if (Platform.OS === 'web') {
      await WebBrowser.openBrowserAsync(url);
      setPesanInfo({
        tipe: 'ok',
        teks: 'Halaman pembayaran Midtrans dibuka. Setelah bayar, gunakan tombol Simulator atau Cek Status.',
      });
      return;
    }
    setSnapUrlAktif(url);
  };

  const bukaSimulatorSandbox = async () => {
    await WebBrowser.openBrowserAsync(SIMULATOR_SANDBOX_URL);
    await cekStatusServer();
  };

  const mulaiPembayaran = async (forceNew = false) => {
    if (!tagihan) return;
    setPesanInfo(null);

    if (!forceNew && tagihan.status === 'PENDING' && tagihan.snapRedirectUrl) {
      await bukaHalamanMidtrans(tagihan.snapRedirectUrl);
      return;
    }

    setMemuatSnap(true);
    try {
      const hasil = await buatTransaksiMidtrans(tagihan.id, {
        forceNew,
        finishUrl: FINISH_CALLBACK_URL,
      });

      if (!hasil.ok) {
        setPesanInfo({ tipe: 'err', teks: hasil.error ?? 'Gagal membuat transaksi Midtrans.' });
        return;
      }

      if (hasil.alreadySettled || hasil.status === 'LUNAS') {
        setSnapUrlAktif(null);
        setPesanInfo({
          tipe: 'ok',
          teks: 'Transaksi sudah diverifikasi lunas oleh server.',
        });
        return;
      }

      if (hasil.redirectUrl) {
        await bukaHalamanMidtrans(hasil.redirectUrl);
      } else {
        setPesanInfo({
          tipe: 'err',
          teks: 'Server tidak mengembalikan URL pembayaran Midtrans Snap.',
        });
      }
    } finally {
      setMemuatSnap(false);
    }
  };

  const tampilkanWebView = Boolean(
    snapUrlAktif && Platform.OS !== 'web' && tagihan?.status !== 'LUNAS'
  );

  if (tampilkanWebView && snapUrlAktif) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.webHeader}>
          <Pressable
            onPress={() => {
              setSnapUrlAktif(null);
              void cekStatusServer();
            }}
            accessibilityRole="button"
            style={styles.backBtn}
          >
            <Ikon nama="kembali" size={18} color={PRAKTO.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.webTitle}>Midtrans Sandbox</Text>
            <Text style={styles.webSub} numberOfLines={1}>
              {tagihan?.orderIdMidtrans || 'Checkout Pembayaran Denda'}
            </Text>
          </View>
          <Pressable
            onPress={() => void bukaSimulatorSandbox()}
            accessibilityRole="button"
            style={styles.simChip}
          >
            <Text style={styles.simChipText}>Simulator</Text>
          </Pressable>
          <Pressable
            onPress={() => void WebBrowser.openBrowserAsync(snapUrlAktif)}
            accessibilityRole="button"
            style={styles.browserChip}
          >
            <Text style={styles.browserChipText}>Browser</Text>
          </Pressable>
        </View>

        <WebView
          source={{ uri: snapUrlAktif }}
          style={{ flex: 1, backgroundColor: PRAKTO.card }}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.webLoading}>
              <ActivityIndicator size="large" color={PRAKTO.primary} />
              <Text style={styles.webLoadingText}>Memuat halaman Midtrans Snap...</Text>
            </View>
          )}
          onShouldStartLoadWithRequest={(req) => {
            const url = req.url || '';
            if (url.startsWith(FINISH_CALLBACK_URL)) {
              setSnapUrlAktif(null);
              void cekStatusServer();
              return false;
            }
            if (
              url &&
              !url.startsWith('http://') &&
              !url.startsWith('https://') &&
              !url.startsWith('about:') &&
              !url.startsWith('blob:')
            ) {
              void Linking.openURL(url).catch(() => {});
              return false;
            }
            return true;
          }}
          onNavigationStateChange={(nav) => {
            if (
              nav.url.startsWith(FINISH_CALLBACK_URL) ||
              nav.url.includes('transaction_status=settlement') ||
              nav.url.includes('transaction_status=capture')
            ) {
              setSnapUrlAktif(null);
              void cekStatusServer();
            }
          }}
        />
      </View>
    );
  }

  if (!tagihan) {
    return (
      <View style={[styles.emptyWrap, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.emptyTitle}>Tagihan tidak ditemukan</Text>
        <Text style={styles.emptySub}>
          Tagihan mungkin masih dimuat dari Firestore atau sudah tidak tersedia.
        </Text>
        <Pressable onPress={() => router.back()} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  // Halaman khusus "Pembayaran Berhasil" otomatis tampil ketika webhook/verifikasi mengubah status jadi LUNAS.
  if (tagihan.status === 'LUNAS') {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 36 },
        ]}
      >
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.backBtn}>
              <Ikon nama="kembali" size={18} color={PRAKTO.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle}>Bukti Pembayaran</Text>
              <Text style={styles.pageSub}>Terverifikasi Webhook Midtrans</Text>
            </View>
            <View style={styles.verifiedPill}>
              <Text style={styles.verifiedPillText}>LUNAS</Text>
            </View>
          </View>

          <View style={styles.successCard}>
            <View style={styles.successIconRing}>
              <Ikon nama="centang" size={38} color={PRAKTO.primary} />
            </View>
            <Text style={styles.successTitle}>Pembayaran Berhasil</Text>
            <Text style={styles.successSub}>
              Tagihan denda praktikum telah diverifikasi lunas melalui server Midtrans.
            </Text>
            <Text style={styles.successNominal}>
              Rp {tagihan.nominal.toLocaleString('id-ID')}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Rincian Transaksi</Text>
            <DetailRow label="Praktikum" value={`${tagihan.namaSesi} • ${tagihan.kelas}`} />
            <DetailRow label="Tanggal Tagihan" value={tagihan.tanggalTagihan} />
            <DetailRow
              label="Order ID Midtrans"
              value={tagihan.orderIdMidtrans || '-'}
              mono
            />
            <DetailRow
              label="Metode Pembayaran"
              value={tagihan.metodePembayaran ? tagihan.metodePembayaran.toUpperCase() : 'MIDTRANS'}
            />
            <DetailRow
              label="Waktu Lunas"
              value={formatWaktuIso(tagihan.dibayarPada || tagihan.updatedAtIso)}
            />
            <DetailRow
              label="Status Kehadiran"
              value={`TERLAMBAT (+${tagihan.menitKeterlambatan} MNT)`}
              badgeColor={{ bg: PRAKTO.amberSoft, fg: PRAKTO.amber }}
            />
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>
                Pelunasan denda sudah tercatat di riwayat pembayaran dan dashboard keuangan Aslab. Status kehadiran tetap tercatat terlambat sesuai ketentuan SRS.
              </Text>
            </View>
          </View>

          <View style={styles.actionStack}>
            <Pressable
              onPress={() => router.replace('/praktikan/pembayaran' as never)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
            >
              <Text style={styles.primaryBtnText}>Lihat Riwayat Pembayaran</Text>
              <Ikon nama="panahKanan" size={16} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => router.replace('/praktikan/beranda' as never)}
              accessibilityRole="button"
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>Kembali ke Beranda</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  const badge = infoStatus(tagihan.status);
  const bisaBayar =
    tagihan.status === 'BELUM_DIBAYAR' ||
    tagihan.status === 'PENDING' ||
    tagihan.status === 'FAILED';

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
            <Text style={styles.pageTitle}>Pembayaran Denda</Text>
            <Text style={styles.pageSub}>Midtrans Sandbox • Verifikasi Server</Text>
          </View>
          <Pressable
            onPress={() => router.push('/praktikan/pembayaran' as never)}
            accessibilityRole="button"
            style={styles.historyChip}
          >
            <Text style={styles.historyChipText}>Riwayat</Text>
          </Pressable>
        </View>

        {!backendSiap && (
          <View style={styles.warnBox}>
            <Text style={styles.warnTitle}>URL Backend Vercel Belum Diatur</Text>
            <Text style={styles.warnText}>
              Isi variabel EXPO_PUBLIC_PAYMENT_API_URL pada file .env dengan URL Vercel backend kamu agar transaksi Midtrans dapat dibuat.
            </Text>
          </View>
        )}

        {/* Hero Nominal Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={[styles.statusBadge, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
              <Text style={styles.heroBadgeText}>{badge.label}</Text>
            </View>
            <Text style={styles.heroDate}>{tagihan.tanggalTagihan}</Text>
          </View>
          <Text style={styles.heroNominal}>Rp {tagihan.nominal.toLocaleString('id-ID')}</Text>
          <Text style={styles.heroCourse}>
            {tagihan.namaSesi} • {tagihan.kelas}
          </Text>
          <Text style={styles.heroReason}>
            Terlambat {tagihan.menitKeterlambatan} menit • {tagihan.alasan}
          </Text>
        </View>

        {tagihan.status === 'FAILED' && (
          <View style={styles.failedBanner}>
            <Ikon nama="peringatan" size={18} color={PRAKTO.red} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.failedTitle}>Pembayaran Gagal / Kedaluwarsa</Text>
              <Text style={styles.failedSub}>
                Transaksi sebelumnya belum berhasil diselesaikan. Buat transaksi baru untuk melakukan pembayaran ulang.
              </Text>
            </View>
          </View>
        )}

        {pesanInfo && (
          <View
            style={[
              styles.feedbackBox,
              pesanInfo.tipe === 'ok' ? styles.feedbackOk : styles.feedbackErr,
            ]}
          >
            <Text
              style={[
                styles.feedbackText,
                { color: pesanInfo.tipe === 'ok' ? PRAKTO.primary : PRAKTO.red },
              ]}
            >
              {pesanInfo.teks}
            </Text>
          </View>
        )}

        {/* Detail Tagihan */}
        <View style={styles.card}>
          <Text style={styles.cardHeading}>Detail Tagihan & Transaksi</Text>
          <DetailRow label="Status Tagihan" value={badge.label} badgeColor={badge} />
          <DetailRow label="Order ID Midtrans" value={tagihan.orderIdMidtrans || 'Belum dibuat'} mono />
          <DetailRow
            label="Metode Pembayaran"
            value={tagihan.metodePembayaran ? tagihan.metodePembayaran.toUpperCase() : '-'}
          />
          <DetailRow
            label="Waktu Lunas"
            value={tagihan.dibayarPada ? formatWaktuIso(tagihan.dibayarPada) : '-'}
          />
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>
              Catatan SRS: Pembayaran denda melunasi tagihan administrasi dan tidak mengubah status kehadiran (presensi tetap tercatat terlambat).
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        {bisaBayar && (
          <View style={styles.actionStack}>
            <Pressable
              onPress={() => void mulaiPembayaran(tagihan.status === 'FAILED')}
              disabled={memuatSnap || memverifikasi}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryBtn,
                (memuatSnap || memverifikasi) && { opacity: 0.65 },
                pressed && { opacity: 0.9 },
              ]}
            >
              {memuatSnap ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>
                    {tagihan.status === 'PENDING'
                      ? 'Lanjutkan Pembayaran Midtrans'
                      : tagihan.status === 'FAILED'
                      ? 'Buat Transaksi Baru'
                      : 'Bayar Sekarang (Midtrans Sandbox)'}
                  </Text>
                  <Ikon nama="panahKanan" size={16} color="#FFFFFF" />
                </>
              )}
            </Pressable>

            {tagihan.status === 'PENDING' && (
              <>
                <Pressable
                  onPress={() => void bukaSimulatorSandbox()}
                  disabled={memuatSnap || memverifikasi}
                  accessibilityRole="button"
                  style={styles.simulatorBtn}
                >
                  <Text style={styles.simulatorBtnText}>Buka Simulator Midtrans (VA / QRIS)</Text>
                </Pressable>

                <Pressable
                  onPress={() => void mulaiPembayaran(true)}
                  disabled={memuatSnap || memverifikasi}
                  accessibilityRole="button"
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryBtnText}>Ganti Metode / Buat Order Baru</Text>
                </Pressable>
              </>
            )}

            {!!tagihan.orderIdMidtrans && (
              <Pressable
                onPress={() => void cekStatusServer()}
                disabled={memuatSnap || memverifikasi}
                accessibilityRole="button"
                style={styles.secondaryBtn}
              >
                {memverifikasi ? (
                  <ActivityIndicator size="small" color={PRAKTO.primary} />
                ) : (
                  <Text style={styles.secondaryBtnText}>Cek & Verifikasi Status Pembayaran</Text>
                )}
              </Pressable>
            )}
          </View>
        )}

        {/* Riwayat percobaan transaksi untuk tagihan ini */}
        {riwayatTagihanIni.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Riwayat Percobaan Transaksi</Text>
            {riwayatTagihanIni.map((tx) => {
              const txBadge = infoStatus(tx.status);
              return (
                <View key={tx.id} style={styles.txItem}>
                  <View style={styles.txTopRow}>
                    <Text style={styles.txOrder} numberOfLines={1}>
                      {tx.orderIdMidtrans}
                    </Text>
                    <View style={[styles.txPill, { backgroundColor: txBadge.bg }]}>
                      <Text style={[styles.txPillText, { color: txBadge.fg }]}>
                        {txBadge.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.txMeta}>
                    {formatWaktuIso(tx.waktuTransaksiIso)}
                    {tx.metodePembayaran ? ` • ${tx.metodePembayaran.toUpperCase()}` : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function DetailRow({
  label,
  value,
  mono,
  badgeColor,
}: {
  label: string;
  value: string;
  mono?: boolean;
  badgeColor?: { bg: string; fg: string };
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      {badgeColor ? (
        <View style={[styles.inlineBadge, { backgroundColor: badgeColor.bg }]}>
          <Text style={[styles.inlineBadgeText, { color: badgeColor.fg }]}>{value}</Text>
        </View>
      ) : (
        <Text style={[styles.detailValue, mono && { fontFamily: PRAKTO.mono }]} selectable>
          {value}
        </Text>
      )}
    </View>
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
  pageTitle: { fontSize: 19, fontWeight: '800', color: PRAKTO.text },
  pageSub: { fontSize: 12, color: PRAKTO.sub, fontFamily: PRAKTO.mono },
  historyChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: PRAKTO.emeraldSoft,
  },
  historyChipText: { fontSize: 12.5, fontWeight: '800', color: PRAKTO.primary },
  verifiedPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
  },
  verifiedPillText: { fontSize: 11, fontWeight: '800', color: PRAKTO.primary },
  successCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    alignItems: 'center',
    gap: 8,
  },
  successIconRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successTitle: { fontSize: 22, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  successSub: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center', lineHeight: 19 },
  successNominal: {
    marginTop: 6,
    fontSize: 30,
    fontWeight: '800',
    color: PRAKTO.primary,
    fontFamily: PRAKTO.mono,
  },
  warnBox: {
    backgroundColor: PRAKTO.amberSoft,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
    borderRadius: 16,
    padding: 14,
    gap: 4,
  },
  warnTitle: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.amber },
  warnText: { fontSize: 12.5, color: PRAKTO.text, lineHeight: 18 },
  heroCard: {
    backgroundColor: PRAKTO.primary,
    borderRadius: 22,
    padding: 20,
    gap: 6,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  heroBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  heroDate: { color: '#D1FAE5', fontSize: 11.5, fontFamily: PRAKTO.mono },
  heroNominal: { fontSize: 32, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5, marginTop: 4 },
  heroCourse: { fontSize: 15.5, fontWeight: '700', color: '#FFFFFF' },
  heroReason: { fontSize: 12.5, color: '#D1FAE5', lineHeight: 18 },
  failedBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: PRAKTO.redSoft,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
    borderRadius: 16,
    padding: 14,
  },
  failedTitle: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.red },
  failedSub: { fontSize: 12.5, color: PRAKTO.text, lineHeight: 18 },
  feedbackBox: { borderRadius: 14, padding: 13, borderWidth: 1 },
  feedbackOk: { backgroundColor: PRAKTO.emeraldSoft, borderColor: PRAKTO.greenBorder },
  feedbackErr: { backgroundColor: PRAKTO.redSoft, borderColor: PRAKTO.redBorder },
  feedbackText: { fontSize: 13, fontWeight: '700', lineHeight: 18 },
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 11,
  },
  cardHeading: { fontSize: 15.5, fontWeight: '800', color: PRAKTO.text },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  detailLabel: { fontSize: 13, color: PRAKTO.sub },
  detailValue: { fontSize: 13, fontWeight: '700', color: PRAKTO.text, textAlign: 'right', flexShrink: 1 },
  inlineBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  inlineBadgeText: { fontSize: 10.5, fontWeight: '800' },
  noticeBox: {
    backgroundColor: PRAKTO.track,
    borderRadius: 12,
    padding: 12,
    marginTop: 2,
  },
  noticeText: { fontSize: 12, color: PRAKTO.sub, lineHeight: 17 },
  actionStack: { gap: 10 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: PRAKTO.primary,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
  simulatorBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRAKTO.amberSoft,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  simulatorBtnText: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.amber },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.primary },
  txItem: {
    borderTopWidth: 1,
    borderTopColor: PRAKTO.border,
    paddingTop: 10,
    gap: 4,
  },
  txTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  txOrder: { flex: 1, fontSize: 12, fontFamily: PRAKTO.mono, fontWeight: '700', color: PRAKTO.text },
  txPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  txPillText: { fontSize: 10, fontWeight: '800' },
  txMeta: { fontSize: 11.5, color: PRAKTO.sub },
  webHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: PRAKTO.card,
    borderBottomWidth: 1,
    borderBottomColor: PRAKTO.border,
  },
  webTitle: { fontSize: 15.5, fontWeight: '800', color: PRAKTO.text },
  webSub: { fontSize: 11.5, color: PRAKTO.sub, fontFamily: PRAKTO.mono },
  simChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: PRAKTO.amberSoft,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
  },
  simChipText: { fontSize: 11.5, fontWeight: '800', color: PRAKTO.amber },
  browserChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: PRAKTO.emeraldSoft,
  },
  browserChipText: { fontSize: 11.5, fontWeight: '700', color: PRAKTO.primary },
  webLoading: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRAKTO.bg,
    gap: 10,
  },
  webLoadingText: { fontSize: 13, color: PRAKTO.sub, fontWeight: '600' },
  emptyWrap: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  emptySub: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center' },
  backFallbackBtn: {
    marginTop: 4,
    backgroundColor: PRAKTO.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  backFallbackText: { color: '#FFFFFF', fontWeight: '700' },
});
