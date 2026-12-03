import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { DropdownSelect } from '../../../components/DropdownSelect';
import { EmptyState } from '../../../components/EmptyState';
import { Ikon } from '../../../components/Ikon';
import { formatJamRentang, formatTanggalPanjang } from '../../../constants/format';
import { ajukanIzin, useIzinSesiPraktikan } from '../../../constants/izinStore';
import { usePresensiPraktikanSesi } from '../../../constants/presensiStore';
import { sesiBerkaitan, useSesi } from '../../../constants/sesiStore';
import { useCurrentUser } from '../../../hooks/use-current-user';

const KATEGORI_IZIN = [
  { value: 'Sakit (Dengan Surat Dokter)', label: 'Sakit (Dengan Surat Dokter)' },
  { value: 'Darurat Keluarga', label: 'Darurat Keluarga' },
  { value: 'Dispensasi Akademik / Lomba', label: 'Dispensasi Akademik / Lomba' },
  { value: 'Keperluan Mendesak Lainnya', label: 'Keperluan Mendesak Lainnya' },
];

export default function DetailSesiPraktikan() {
  const { id, bukaIzin } = useLocalSearchParams<{ id: string; bukaIzin?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const sesi = useSesi(id);
  const praktikan = useCurrentUser('praktikan');

  const existing = usePresensiPraktikanSesi(sesi?.id, praktikan.id);
  const waktuHadir = existing?.waktuKehadiran ?? null;
  const hasAttended = !!existing;

  const existingIzin = useIzinSesiPraktikan(sesi?.id, praktikan.id);
  const hasRequestedIzin = !!existingIzin;

  const [lastKey, setLastKey] = useState(`${id ?? ''}:${bukaIzin ?? ''}`);
  const [izinOpen, setIzinOpen] = useState(() => bukaIzin === '1');
  const [kategoriIzin, setKategoriIzin] = useState(KATEGORI_IZIN[0].value);
  const [alasanIzin, setAlasanIzin] = useState('');
  const [submittingIzin, setSubmittingIzin] = useState(false);
  const [errorIzin, setErrorIzin] = useState<string | null>(null);
  const [showIzinModal, setShowIzinModal] = useState(false);

  const currentKey = `${id ?? ''}:${bukaIzin ?? ''}`;
  if (currentKey !== lastKey) {
    setLastKey(currentKey);
    setIzinOpen(bukaIzin === '1');
    setErrorIzin(null);
  }

  const kembali = () => {
    if (izinOpen && bukaIzin !== '1') {
      setIzinOpen(false);
      setErrorIzin(null);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/praktikan/beranda' as never);
  };

  if (!sesi) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Pressable onPress={kembali} style={styles.backBtn} accessibilityRole="button">
            <Ikon nama="kembali" size={20} color={PRAKTO.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Detail Sesi</Text>
          </View>
        </View>
        <View style={styles.center}>
          <EmptyState
            ikon="kosong"
            judul="Sesi tidak ditemukan"
            deskripsi="Sesi yang kamu cari tidak ada dalam daftar."
          />
        </View>
      </View>
    );
  }

  if (!sesiBerkaitan(sesi, praktikan)) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Pressable onPress={kembali} style={styles.backBtn} accessibilityRole="button">
            <Ikon nama="kembali" size={20} color={PRAKTO.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Detail Sesi</Text>
          </View>
        </View>
        <View style={styles.center}>
          <EmptyState
            ikon="kunci"
            judul="Sesi ini bukan untuk kelasmu"
            deskripsi={`Sesi ini untuk kelas ${sesi.kelas}, sedangkan kamu terdaftar di kelas ${praktikan.kelas ?? '-'}.`}
          />
        </View>
      </View>
    );
  }

  const modeFormIzin = izinOpen && !hasAttended && !hasRequestedIzin && sesi.status !== 'ditutup';

  const handleAjukanIzin = async () => {
    if (submittingIzin) return;
    const isi = alasanIzin.trim();
    if (!isi) {
      setErrorIzin('Alasan ketidakhadiran wajib diisi dan tidak boleh kosong.');
      return;
    }

    setErrorIzin(null);
    setSubmittingIzin(true);

    const alasanGabungan = kategoriIzin ? `[${kategoriIzin}] ${isi}` : isi;
    const hasil = await ajukanIzin({
      sesi,
      praktikan,
      alasan: alasanGabungan,
    });

    setSubmittingIzin(false);

    if (!hasil.ok) {
      setErrorIzin(hasil.error ?? 'Pengajuan izin tidak dapat diproses.');
      return;
    }

    setIzinOpen(false);
    setAlasanIzin('');
    setShowIzinModal(true);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={kembali} style={styles.backBtn} accessibilityRole="button">
          <Ikon nama="kembali" size={20} color={PRAKTO.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            {modeFormIzin ? 'Pengajuan Izin' : 'Detail Sesi'}
          </Text>
          <Text style={styles.headerSub}>
            {modeFormIzin ? 'Formulir Ketidakhadiran' : `${sesi.nama} • Kelas ${sesi.kelas}`}
          </Text>
        </View>
        <View style={styles.rolePill}>
          <Text style={styles.rolePillText}>PRAKTIKAN</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          {modeFormIzin ? (
            /* Tampilan Formulir Pengajuan Izin (Referensi 4) */
            <>
              <View style={styles.selectedSessionCard}>
                <View style={styles.selectedTop}>
                  <Text style={styles.selectedTag}>SESI TERPILIH</Text>
                  <Text style={styles.selectedTime}>
                    {formatJamRentang(sesi.waktuMulai, sesi.waktuSelesai)}
                  </Text>
                </View>
                <Text style={styles.selectedTitle}>
                  {sesi.nama} • Kelas {sesi.kelas}
                </Text>
                <Text style={styles.selectedSub}>
                  {formatTanggalPanjang(sesi.waktuMulai)} • {sesi.ruang}
                </Text>
              </View>

              <DropdownSelect
                theme="light"
                label="Kategori Izin"
                value={kategoriIzin}
                options={KATEGORI_IZIN}
                onChange={setKategoriIzin}
                disabled={submittingIzin}
              />

              <View style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>Alasan Ketidakhadiran</Text>
                <TextInput
                  value={alasanIzin}
                  onChangeText={(t) => {
                    setAlasanIzin(t);
                    if (errorIzin) setErrorIzin(null);
                  }}
                  placeholder="Jelaskan alasan singkat dan jelas untuk asisten..."
                  placeholderTextColor={PRAKTO.muted}
                  style={styles.textArea}
                  multiline
                  maxLength={300}
                  editable={!submittingIzin}
                />
                <Text style={styles.charHint}>{alasanIzin.length}/300 karakter</Text>
              </View>

              <View style={styles.infoNote}>
                <Text style={styles.infoNoteText}>
                  Jika disetujui oleh Asprak, statusmu dicatat sebagai Tidak Hadir dengan Izin (Excused Absence) dan dibebaskan dari denda keterlambatan.
                </Text>
              </View>

              {!!errorIzin && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorIzin}</Text>
                </View>
              )}
            </>
          ) : (
            /* Tampilan Detail Sesi */
            <>
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.sesiTitle}>{sesi.nama}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          sesi.status === 'dibuka'
                            ? PRAKTO.emeraldSoft
                            : sesi.status === 'ditutup'
                            ? PRAKTO.redSoft
                            : PRAKTO.track,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color:
                            sesi.status === 'dibuka'
                              ? PRAKTO.primary
                              : sesi.status === 'ditutup'
                              ? PRAKTO.red
                              : PRAKTO.sub,
                        },
                      ]}
                    >
                      {sesi.status === 'dibuka'
                        ? 'DIBUKA'
                        : sesi.status === 'ditutup'
                        ? 'DITUTUP'
                        : 'MENDATANG'}
                    </Text>
                  </View>
                </View>

                <InfoLine label="Kelas" value={sesi.kelas} />
                <InfoLine label="Tanggal" value={formatTanggalPanjang(sesi.waktuMulai)} />
                <InfoLine
                  label="Waktu"
                  value={formatJamRentang(sesi.waktuMulai, sesi.waktuSelesai)}
                  mono
                />
                <InfoLine label="Ruang" value={sesi.ruang} />
              </View>

              {hasAttended ? (
                <View
                  style={[
                    styles.panel,
                    existing.terlambat ? styles.panelWarn : styles.panelOk,
                  ]}
                >
                  <Ikon
                    nama="centang"
                    size={34}
                    color={existing.terlambat ? PRAKTO.amber : PRAKTO.primary}
                  />
                  <Text
                    style={[
                      styles.panelTitle,
                      { color: existing.terlambat ? PRAKTO.amber : PRAKTO.primary },
                    ]}
                  >
                    {existing.terlambat
                      ? 'Presensi Tercatat (Terlambat)'
                      : 'Presensi Sudah Tercatat'}
                  </Text>
                  <Text style={styles.panelText}>
                    Kamu hadir pukul {waktuHadir} WIB.
                    {existing.terlambat
                      ? ` Terlambat ${existing.menitTerlambat ?? 1} menit melewati batas toleransi — tagihan denda dapat dilihat di menu Rekap.`
                      : ' Hadir tepat waktu.'}
                  </Text>
                </View>
              ) : existingIzin ? (
                <View
                  style={[
                    styles.panel,
                    existingIzin.status === 'disetujui'
                      ? styles.panelOk
                      : existingIzin.status === 'ditolak'
                      ? styles.panelBad
                      : styles.panelWarn,
                  ]}
                >
                  <Ikon
                    nama={
                      existingIzin.status === 'disetujui'
                        ? 'centang'
                        : existingIzin.status === 'ditolak'
                        ? 'kunci'
                        : 'riwayat'
                    }
                    size={34}
                    color={
                      existingIzin.status === 'disetujui'
                        ? PRAKTO.primary
                        : existingIzin.status === 'ditolak'
                        ? PRAKTO.red
                        : PRAKTO.amber
                    }
                  />
                  <Text
                    style={[
                      styles.panelTitle,
                      {
                        color:
                          existingIzin.status === 'disetujui'
                            ? PRAKTO.primary
                            : existingIzin.status === 'ditolak'
                            ? PRAKTO.red
                            : PRAKTO.amber,
                      },
                    ]}
                  >
                    {existingIzin.status === 'disetujui'
                      ? 'Permohonan Izin Disetujui'
                      : existingIzin.status === 'ditolak'
                      ? 'Permohonan Izin Ditolak'
                      : 'Menunggu Persetujuan Asprak'}
                  </Text>
                  <Text style={styles.panelText}>
                    Alasan: &quot;{existingIzin.alasan}&quot;
                  </Text>
                  {existingIzin.status === 'disetujui' && (
                    <Text style={[styles.panelText, { color: PRAKTO.primary, fontWeight: '700' }]}>
                      Status: Tidak hadir dengan izin (Excused Absence) • Bebas denda keterlambatan.
                    </Text>
                  )}
                  {!!existingIzin.diprosesOleh && (
                    <Text style={styles.asprakNote}>
                      Diproses oleh asprak: {existingIzin.diprosesOleh}
                    </Text>
                  )}
                </View>
              ) : sesi.status === 'belum_dibuka' ? (
                <View style={styles.panel}>
                  <Ikon nama="kunci" size={32} color={PRAKTO.sub} />
                  <Text style={styles.panelTitle}>Sesi belum dibuka</Text>
                  <Text style={styles.panelText}>
                    Tunggu asprak membuka sesi. Tombol presensi akan aktif setelah sesi dibuka.
                  </Text>
                </View>
              ) : sesi.status === 'ditutup' ? (
                <View style={[styles.panel, styles.panelBad]}>
                  <Ikon nama="kunci" size={32} color={PRAKTO.red} />
                  <Text style={[styles.panelTitle, { color: PRAKTO.red }]}>
                    Sesi telah ditutup
                  </Text>
                  <Text style={styles.panelText}>
                    Presensi tidak dapat dilakukan karena sesi sudah ditutup dan kamu tidak tercatat hadir.
                  </Text>
                </View>
              ) : (
                <View style={[styles.panel, styles.panelOk]}>
                  <Ikon nama="play" size={32} color={PRAKTO.primary} />
                  <Text style={[styles.panelTitle, { color: PRAKTO.primary }]}>
                    Sesi sedang dibuka
                  </Text>
                  <Text style={styles.panelText}>
                    Lakukan presensi berbasis lokasi laboratorium sekarang melalui halaman Presensi.
                  </Text>
                  {!!sesi.catatan && (
                    <Text style={styles.asprakNote}>Catatan asprak: {sesi.catatan}</Text>
                  )}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Footer Sticky CTA */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.footInner}>
          {modeFormIzin ? (
            <Pressable
              onPress={() => void handleAjukanIzin()}
              disabled={submittingIzin}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.ctaPrimary,
                submittingIzin && { opacity: 0.7 },
                pressed && !submittingIzin && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.ctaPrimaryText}>
                {submittingIzin ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Izin'}
              </Text>
              <Ikon nama="kirim" size={17} color="#FFFFFF" />
            </Pressable>
          ) : hasAttended ? (
            <Pressable
              onPress={() => router.navigate('/praktikan/riwayat' as never)}
              style={styles.ctaPrimary}
            >
              <Text style={styles.ctaPrimaryText}>Lihat Rekap & Tagihan</Text>
              <Ikon nama="panahKanan" size={17} color="#FFFFFF" />
            </Pressable>
          ) : hasRequestedIzin ? (
            <Pressable
              onPress={() => setShowIzinModal(true)}
              style={styles.ctaOutline}
            >
              <Text style={styles.ctaOutlineText}>Lihat Detail Pengajuan Izin</Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8 }}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/praktikan/presensi',
                    params: { sesiId: sesi.id },
                  } as never)
                }
                disabled={sesi.status !== 'dibuka'}
                style={[
                  styles.ctaPrimary,
                  sesi.status !== 'dibuka' && { backgroundColor: '#90ABA0' },
                ]}
              >
                <Text style={styles.ctaPrimaryText}>
                  {sesi.status === 'dibuka'
                    ? 'Presensi Sekarang'
                    : sesi.status === 'ditutup'
                    ? 'Sesi Ditutup'
                    : 'Presensi Belum Tersedia'}
                </Text>
                {sesi.status === 'dibuka' && (
                  <Ikon nama="panahKanan" size={17} color="#FFFFFF" />
                )}
              </Pressable>

              {sesi.status !== 'ditutup' && (
                <Pressable
                  onPress={() => {
                    setErrorIzin(null);
                    setIzinOpen(true);
                  }}
                  style={styles.ctaOutline}
                >
                  <Text style={styles.ctaOutlineText}>Ajukan Izin Ketidakhadiran</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>

      {/* Modal Detail Izin */}
      <ConfirmModal
        theme="light"
        visible={showIzinModal}
        onClose={() => setShowIzinModal(false)}
        ikon={existingIzin?.status === 'ditolak' ? 'kunci' : 'centang'}
        tone={existingIzin?.status === 'ditolak' ? 'danger' : 'success'}
        title={
          existingIzin?.status === 'disetujui'
            ? 'Izin Telah Disetujui'
            : existingIzin?.status === 'ditolak'
            ? 'Izin Ditolak'
            : 'Pengajuan Izin Terkirim'
        }
        message={
          existingIzin?.status === 'disetujui'
            ? 'Permohonan izin ketidakhadiranmu telah disetujui oleh asprak (Excused Absence & bebas denda).'
            : existingIzin?.status === 'ditolak'
            ? 'Permohonan izin ketidakhadiranmu ditolak oleh asprak.'
            : 'Permohonan izin ketidakhadiranmu telah disimpan dan sedang menunggu persetujuan asprak.'
        }
        actions={
          <>
            <View style={styles.dRow}>
              <Text style={styles.dLabel}>Status</Text>
              <Text
                style={[
                  styles.dValue,
                  {
                    color:
                      existingIzin?.status === 'disetujui'
                        ? PRAKTO.primary
                        : existingIzin?.status === 'ditolak'
                        ? PRAKTO.red
                        : PRAKTO.amber,
                  },
                ]}
              >
                {existingIzin?.status === 'disetujui'
                  ? 'DISETUJUI'
                  : existingIzin?.status === 'ditolak'
                  ? 'DITOLAK'
                  : 'MENUNGGU PERSETUJUAN'}
              </Text>
            </View>
            <View style={styles.dRow}>
              <Text style={styles.dLabel}>Praktikum</Text>
              <Text style={styles.dValue}>{sesi.nama}</Text>
            </View>
            <View style={styles.dRow}>
              <Text style={styles.dLabel}>Alasan</Text>
              <Text style={styles.dValue}>{existingIzin?.alasan ?? '-'}</Text>
            </View>
            {!!existingIzin?.diprosesOleh && (
              <View style={styles.dRow}>
                <Text style={styles.dLabel}>Diproses oleh</Text>
                <Text style={styles.dValue}>{existingIzin.diprosesOleh}</Text>
              </View>
            )}
            <Pressable
              onPress={() => setShowIzinModal(false)}
              style={styles.ctaPrimary}
            >
              <Text style={styles.ctaPrimaryText}>Tutup</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setShowIzinModal(false);
                router.navigate('/praktikan/riwayat' as never);
              }}
              style={styles.ghostLink}
            >
              <Text style={styles.ghostLinkText}>Lihat Rekap & Status Izin</Text>
            </Pressable>
          </>
        }
      />
    </View>
  );
}

function InfoLine({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, mono && { fontFamily: PRAKTO.mono }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 19, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 1 },
  rolePill: {
    backgroundColor: PRAKTO.amberSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
  },
  rolePillText: { fontSize: 10.5, fontWeight: '800', color: PRAKTO.amber, letterSpacing: 0.5 },
  scroll: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 28 },
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14 },
  selectedSessionCard: {
    backgroundColor: PRAKTO.amberSoft,
    borderRadius: 18,
    padding: 16,
    gap: 5,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
  },
  selectedTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectedTag: { fontSize: 11, fontWeight: '800', color: PRAKTO.amber, letterSpacing: 0.6 },
  selectedTime: { fontSize: 11.5, fontWeight: '700', color: PRAKTO.amber, fontFamily: PRAKTO.mono },
  selectedTitle: { fontSize: 16, fontWeight: '800', color: '#5C3409', marginTop: 2 },
  selectedSub: { fontSize: 12.5, color: '#8A5316' },
  fieldWrap: { gap: 6 },
  fieldLabel: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.text },
  textArea: {
    minHeight: 130,
    backgroundColor: PRAKTO.card,
    borderWidth: 1.5,
    borderColor: PRAKTO.border,
    borderRadius: 16,
    padding: 14,
    fontSize: 14.5,
    color: PRAKTO.text,
    textAlignVertical: 'top',
  },
  charHint: { fontSize: 11.5, color: PRAKTO.muted, textAlign: 'right' },
  infoNote: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
  },
  infoNoteText: { fontSize: 12.5, color: PRAKTO.primary, lineHeight: 18, fontWeight: '600' },
  errorBox: {
    backgroundColor: PRAKTO.redSoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
  },
  errorText: { fontSize: 13, color: '#B91C1C', fontWeight: '600' },
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  sesiTitle: { flex: 1, fontSize: 20, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  statusBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  infoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: PRAKTO.track,
  },
  infoLabel: { fontSize: 13, color: PRAKTO.sub },
  infoValue: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.text, textAlign: 'right', flexShrink: 1 },
  panel: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  panelOk: { backgroundColor: PRAKTO.greenSoft, borderColor: PRAKTO.greenBorder },
  panelWarn: { backgroundColor: PRAKTO.amberSoft, borderColor: PRAKTO.amberBorder },
  panelBad: { backgroundColor: PRAKTO.redSoft, borderColor: PRAKTO.redBorder },
  panelTitle: { fontSize: 16, fontWeight: '800', color: PRAKTO.text, textAlign: 'center' },
  panelText: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center', lineHeight: 19 },
  asprakNote: { fontSize: 12.5, color: PRAKTO.text, textAlign: 'center', fontWeight: '600', marginTop: 4 },
  footer: {
    backgroundColor: PRAKTO.bg,
    borderTopWidth: 1,
    borderTopColor: PRAKTO.border,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  footInner: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  ctaPrimary: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: PRAKTO.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  ctaPrimaryText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  ctaOutline: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: PRAKTO.card,
    borderWidth: 1.5,
    borderColor: PRAKTO.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  ctaOutlineText: { fontSize: 14.5, fontWeight: '800', color: PRAKTO.primary },
  dRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  dLabel: { fontSize: 13, color: PRAKTO.sub },
  dValue: { fontSize: 13, color: PRAKTO.text, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  ghostLink: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  ghostLinkText: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.primary },
});
