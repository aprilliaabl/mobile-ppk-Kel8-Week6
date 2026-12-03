import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Button } from '../../../components/Button';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { EmptyState } from '../../../components/EmptyState';
import { Ikon } from '../../../components/Ikon';
import { PetaLokasiPresensi } from '../../../components/PetaLokasiPresensi';
import { ErrorState, LoadingState } from '../../../components/StateView';
import {
  formatJamRentang,
  formatTanggal,
  formatTanggalPanjang,
} from '../../../constants/format';
import { useIzinSesiPraktikan } from '../../../constants/izinStore';
import {
  cariLaboratoriumSesi,
  useLaboratoriumList,
} from '../../../constants/laboratorium';
import {
  cekSudahPresensi,
  submitPresensi,
  usePresensiPraktikanSesi,
} from '../../../constants/presensiStore';
import {
  muatUlangSesi,
  sesiBerkaitan,
  useSesiList,
  useSesiStatus,
} from '../../../constants/sesiStore';
import { validasiSyaratPresensi } from '../../../constants/validasiPresensi';
import { useCurrentUser } from '../../../hooks/use-current-user';
import { useLokasiPresensi } from '../../../hooks/use-lokasi-presensi';

/**
 * FR-17 & FR-18: Halaman Presensi Praktikan bertema Prakto dengan Verifikasi Geofence,
 * OpenStreetMap, dan Validasi Keterlambatan / Denda SRS 5.
 */
export default function HalamanPresensiPraktikan() {
  const { sesiId: paramSesiId } = useLocalSearchParams<{ sesiId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const lebar = width >= 860;

  const praktikan = useCurrentUser('praktikan');
  const semuaSesi = useSesiList();
  const statusSesi = useSesiStatus();
  const daftarLab = useLaboratoriumList();

  const {
    statusLokasi,
    koordinat,
    errorDetail,
    canAskAgain,
    segarkanLokasi,
    bukaPengaturanIzin,
  } = useLokasiPresensi();

  const sesiKelas = useMemo(
    () =>
      semuaSesi
        .filter((s) => sesiBerkaitan(s, praktikan))
        .sort((a, b) => a.waktuMulai.localeCompare(b.waktuMulai)),
    [semuaSesi, praktikan]
  );

  const [manualId, setManualId] = useState<string | null>(null);
  const [lastParamId, setLastParamId] = useState<string | undefined>(paramSesiId);
  const [setuju, setSetuju] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  if (paramSesiId !== lastParamId) {
    setLastParamId(paramSesiId);
    setManualId(null);
    setErrorMsg(null);
  }

  const selectedId = manualId ?? paramSesiId ?? '';

  const sesi = useMemo(() => {
    if (selectedId) {
      const dariSemua = semuaSesi.find((s) => s.id === selectedId);
      if (dariSemua) return dariSemua;
    }
    return (
      sesiKelas.find(
        (s) => s.status === 'dibuka' && !cekSudahPresensi(s.id, praktikan.id)
      ) ??
      sesiKelas.find((s) => s.status === 'dibuka') ??
      sesiKelas[0]
    );
  }, [selectedId, semuaSesi, sesiKelas, praktikan.id]);

  const catatanHadir = usePresensiPraktikanSesi(sesi?.id, praktikan.id);
  const catatanIzin = useIzinSesiPraktikan(sesi?.id, praktikan.id);
  const lab = useMemo(
    () => cariLaboratoriumSesi(sesi, daftarLab),
    [sesi, daftarLab]
  );

  const sudahHadir = !!catatanHadir;
  const sudahIzin = !!catatanIzin;
  const milikKelas = sesi ? sesiBerkaitan(sesi, praktikan) : true;

  const validasi = useMemo(
    () =>
      validasiSyaratPresensi({
        sesi,
        praktikan,
        sudahPresensi: sudahHadir,
        waktuHadir: catatanHadir?.waktuKehadiran,
        statusLokasi,
        koordinat,
        daftarLab,
        errorLokasiDetail: errorDetail,
      }),
    [
      sesi,
      praktikan,
      sudahHadir,
      catatanHadir?.waktuKehadiran,
      statusLokasi,
      koordinat,
      daftarLab,
      errorDetail,
    ]
  );

  const pilihSesi = (id: string) => {
    setManualId(id);
    setSetuju(false);
    setErrorMsg(null);
  };

  const handleKirimPresensi = async () => {
    if (!sesi || !setuju || submitting) return;
    setErrorMsg(null);

    if (!validasi.bolehPresensi) {
      setErrorMsg(
        validasi.ringkasanError ??
          'Syarat presensi belum terpenuhi. Periksa status sesi dan lokasi perangkat.'
      );
      return;
    }

    setSubmitting(true);
    const hasil = await submitPresensi({
      sesi,
      praktikan,
      lokasi: validasi.hasilLokasi.infoLokasiPresensi,
      requireLokasi: true,
    });
    setSubmitting(false);

    if (!hasil.ok) {
      setErrorMsg(hasil.error ?? 'Presensi tidak dapat diproses.');
      return;
    }

    setSetuju(false);
    setShowSuccessModal(true);
  };

  if (statusSesi.loading && semuaSesi.length === 0) {
    return (
      <View style={[styles.root, styles.center]}>
        <LoadingState teks="Memuat data sesi presensi..." />
      </View>
    );
  }

  if (statusSesi.error && semuaSesi.length === 0) {
    return (
      <View style={[styles.root, styles.center]}>
        <ErrorState pesan={statusSesi.error} onCoba={muatUlangSesi} />
      </View>
    );
  }

  const sesiStatusBadge = !sesi
    ? null
    : sesi.status === 'dibuka'
    ? { label: 'DIBUKA', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary }
    : sesi.status === 'belum_dibuka'
    ? { label: 'MENUNGGU', bg: PRAKTO.track, fg: PRAKTO.sub }
    : { label: 'DITUTUP', bg: PRAKTO.redSoft, fg: PRAKTO.red };

  const kembali = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/praktikan/beranda' as never);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        {/* Header Bar */}
        <View style={styles.topHeader}>
          <Pressable
            onPress={kembali}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.75 }]}
          >
            <Ikon nama="kembali" size={20} color={PRAKTO.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.topTitle}>Presensi Praktikum</Text>
            <Text style={styles.topSub}>Verifikasi Geofence Laboratorium</Text>
          </View>
          {sesiStatusBadge && (
            <View style={[styles.topBadge, { backgroundColor: sesiStatusBadge.bg }]}>
              <Text style={[styles.topBadgeText, { color: sesiStatusBadge.fg }]}>
                {sesiStatusBadge.label}
              </Text>
            </View>
          )}
        </View>

        {/* Pemilih Sesi Horizontal */}
        {sesiKelas.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {sesiKelas.map((item) => {
              const aktif = item.id === sesi?.id;
              const hadirItem = !!cekSudahPresensi(item.id, praktikan.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => pilihSesi(item.id)}
                  style={[
                    styles.chip,
                    aktif && styles.chipAktif,
                    !aktif && item.status === 'dibuka' && styles.chipBuka,
                  ]}
                  accessibilityRole="button"
                >
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: aktif
                          ? '#FFFFFF'
                          : hadirItem || item.status === 'dibuka'
                          ? PRAKTO.green
                          : item.status === 'ditutup'
                          ? PRAKTO.red
                          : PRAKTO.muted,
                      },
                    ]}
                  />
                  <Text style={[styles.chipText, aktif && styles.chipTextAktif]}>
                    {item.nama.replace('Praktikum ', '')} ({formatTanggal(item.waktuMulai)})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {!sesi ? (
          <View style={styles.card}>
            <EmptyState
              ikon="kosong"
              judul="Belum ada sesi untuk dipresensi"
              deskripsi={
                praktikan.kelas
                  ? `Belum ada jadwal praktikum yang terdaftar untuk kelas ${praktikan.kelas}.`
                  : 'Jadwal sesi praktikum akan muncul di sini setelah ditambahkan oleh asprak.'
              }
            />
          </View>
        ) : !milikKelas ? (
          <View style={styles.card}>
            <EmptyState
              ikon="kunci"
              judul="Sesi ini bukan untuk kelasmu"
              deskripsi={`Sesi ${sesi.nama} adalah untuk kelas ${sesi.kelas}, sedangkan kamu terdaftar di kelas ${praktikan.kelas}.`}
            />
            <Button
              label="Pilih Sesi Kelas Saya"
              variant="outline"
              onPress={() => setManualId('')}
            />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {/* Heading Sesi */}
            <View style={styles.sesiHeadBlock}>
              <View style={styles.metaLine}>
                <Text style={styles.metaCode}>
                  {lab?.kode ?? 'SESI'} • KELAS {sesi.kelas}
                </Text>
                <Text style={styles.metaTime}>
                  {formatJamRentang(sesi.waktuMulai, sesi.waktuSelesai)}
                </Text>
              </View>
              <Text style={styles.sesiTitle}>{sesi.nama}</Text>
              <Text style={styles.sesiLoc}>
                {lab
                  ? `${lab.nama} • ${lab.gedung} (Toleransi ${lab.gracePeriodMinutes ?? 15} mnt)`
                  : sesi.ruang}{' '}
                • {formatTanggalPanjang(sesi.waktuMulai)}
              </Text>
              {!!sesi.catatan && (
                <View style={styles.noteBox}>
                  <Text style={styles.noteLabel}>CATATAN ASPRAK</Text>
                  <Text style={styles.noteText}>{sesi.catatan}</Text>
                </View>
              )}
            </View>

            <View style={[styles.columns, lebar && styles.columnsWide]}>
              {/* Kolom Peta & Status GPS */}
              <View style={[styles.card, lebar && { flex: 1.15 }]}>
                <View style={styles.mapFrame}>
                  <PetaLokasiPresensi
                    laboratorium={lab}
                    koordinatPerangkat={validasi.hasilLokasi.koordinat}
                    jarakMeter={validasi.hasilLokasi.jarakMeter}
                    dalamRadius={validasi.hasilLokasi.dalamRadius}
                  />
                  {validasi.hasilLokasi.koordinat && (
                    <View style={styles.mapBadgeRow} pointerEvents="none">
                      <View style={styles.coordChip}>
                        <Text style={styles.coordChipText}>
                          {validasi.hasilLokasi.koordinat.latitude.toFixed(4)},{' '}
                          {validasi.hasilLokasi.koordinat.longitude.toFixed(4)}
                        </Text>
                      </View>
                      {validasi.hasilLokasi.jarakMeter !== null && (
                        <View
                          style={[
                            styles.distChip,
                            !validasi.hasilLokasi.dalamRadius && { backgroundColor: PRAKTO.red },
                          ]}
                        >
                          <Text style={styles.distChipText}>
                            Jarak: {validasi.hasilLokasi.jarakMeter} m / {lab?.radius ?? 25} m
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>

                <View style={styles.gpsLockRow}>
                  <View style={styles.gpsIconWrap}>
                    <Ikon
                      nama="perisai"
                      size={20}
                      color={
                        statusLokasi === 'memuat'
                          ? PRAKTO.sub
                          : validasi.lokasiValid
                          ? PRAKTO.primary
                          : PRAKTO.red
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gpsTitle}>
                      {statusLokasi === 'memuat'
                        ? 'Memeriksa Lokasi GPS...'
                        : validasi.lokasiValid
                        ? 'Lokasi GPS Terkunci'
                        : statusLokasi === 'izin_ditolak'
                        ? 'Izin Lokasi Ditolak'
                        : 'Lokasi Belum Tervalidasi'}
                    </Text>
                    <Text style={styles.gpsSub} numberOfLines={2}>
                      {validasi.hasilLokasi.koordinat?.accuracy
                        ? `Akurasi sinyal ±${Math.round(validasi.hasilLokasi.koordinat.accuracy)} m`
                        : validasi.pesanLokasi}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void segarkanLokasi()}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.kalibrasiBtn, pressed && { opacity: 0.75 }]}
                  >
                    <Text style={styles.kalibrasiText}>Kalibrasi</Text>
                  </Pressable>
                </View>
              </View>

              {/* Kolom Checklist & Aksi Presensi */}
              <View style={[styles.rightCol, lebar && { flex: 1 }]}>
                <View style={styles.checkCard}>
                  <CheckRow
                    judul="Status Sesi Praktikum"
                    badge={
                      validasi.sesiValid
                        ? 'AKTIF'
                        : sesi.status === 'belum_dibuka'
                        ? 'MENUNGGU'
                        : 'DITUTUP'
                    }
                    tone={
                      validasi.sesiValid
                        ? 'ok'
                        : sesi.status === 'belum_dibuka'
                        ? 'warn'
                        : 'bad'
                    }
                  />
                  <View style={styles.hairline} />
                  <CheckRow
                    judul="Validasi Lokasi & Radius"
                    badge={
                      statusLokasi === 'memuat'
                        ? 'MEMUAT'
                        : validasi.lokasiValid
                        ? 'OK'
                        : 'DITOLAK'
                    }
                    tone={
                      statusLokasi === 'memuat'
                        ? 'loading'
                        : validasi.lokasiValid
                        ? 'ok'
                        : 'bad'
                    }
                  />
                  <View style={styles.hairline} />
                  <CheckRow
                    judul="Status Kehadiran"
                    badge={
                      sudahHadir
                        ? 'HADIR'
                        : sudahIzin
                        ? 'IZIN'
                        : validasi.belumPresensi
                        ? 'SIAP'
                        : 'TERCATAT'
                    }
                    tone={sudahIzin ? 'warn' : 'ok'}
                  />
                </View>

                {statusLokasi === 'izin_ditolak' && (
                  <View style={styles.permBox}>
                    <Text style={styles.permText}>
                      Akses lokasi diperlukan untuk memastikan kamu berada di dalam radius{' '}
                      {lab?.nama ?? sesi.ruang}.
                    </Text>
                    <View style={styles.permRow}>
                      {canAskAgain && (
                        <Pressable
                          onPress={() => void segarkanLokasi()}
                          style={styles.permPrimary}
                        >
                          <Text style={styles.permPrimaryText}>Berikan Izin</Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => void bukaPengaturanIzin()}
                        style={styles.permOutline}
                      >
                        <Text style={styles.permOutlineText}>Pengaturan</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {(statusLokasi === 'gps_mati' ||
                  statusLokasi === 'gagal' ||
                  statusLokasi === 'akurasi_buruk') && (
                  <Pressable
                    onPress={() => void segarkanLokasi()}
                    style={styles.permOutline}
                  >
                    <Text style={styles.permOutlineText}>Coba Ambil Lokasi Lagi</Text>
                  </Pressable>
                )}

                {sudahHadir ? (
                  <View
                    style={[
                      styles.statusCard,
                      catatanHadir.terlambat ? styles.statusWarn : styles.statusOk,
                    ]}
                  >
                    <Ikon
                      nama="centang"
                      size={32}
                      color={catatanHadir.terlambat ? PRAKTO.amber : PRAKTO.primary}
                    />
                    <Text
                      style={[
                        styles.statusTitle,
                        { color: catatanHadir.terlambat ? PRAKTO.amber : PRAKTO.primary },
                      ]}
                    >
                      {catatanHadir.terlambat
                        ? 'Presensi Tercatat (Terlambat)'
                        : 'Presensi Berhasil Tercatat'}
                    </Text>
                    <Text style={styles.statusDesc}>
                      Hadir pukul {catatanHadir.waktuKehadiran} WIB ({catatanHadir.tanggal})
                      {catatanHadir.lokasi
                        ? ` • Jarak ${catatanHadir.lokasi.jarakMeter} m`
                        : ''}
                      .
                      {catatanHadir.terlambat
                        ? ` Terlambat ${catatanHadir.menitTerlambat ?? 1} menit — 1 tagihan denda keterlambatan telah dibuat.`
                        : ' Hadir tepat waktu dalam batas toleransi.'}
                    </Text>
                    <View style={styles.statusBtns}>
                      <Pressable
                        onPress={() => setShowSuccessModal(true)}
                        style={styles.ctaBtn}
                      >
                        <Text style={styles.ctaText}>Lihat Bukti Kehadiran</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => router.navigate('/praktikan/riwayat' as never)}
                        style={styles.ghostLinkBtn}
                      >
                        <Text style={styles.ghostLinkText}>
                          {catatanHadir.terlambat
                            ? 'Buka Riwayat & Tagihan Denda'
                            : 'Buka Riwayat Kehadiran'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : sudahIzin ? (
                  <View style={[styles.statusCard, styles.statusWarn]}>
                    <Ikon nama="riwayat" size={32} color={PRAKTO.amber} />
                    <Text style={[styles.statusTitle, { color: PRAKTO.amber }]}>
                      Permohonan Izin Tercatat ({catatanIzin.status.toUpperCase()})
                    </Text>
                    <Text style={styles.statusDesc}>
                      Alasan: &quot;{catatanIzin.alasan}&quot;
                    </Text>
                    <Pressable
                      onPress={() => router.push(`/praktikan/sesi/${sesi.id}` as never)}
                      style={styles.permOutline}
                    >
                      <Text style={styles.permOutlineText}>Lihat Detail Sesi</Text>
                    </Pressable>
                  </View>
                ) : sesi.status === 'belum_dibuka' ? (
                  <View style={styles.statusCard}>
                    <Ikon nama="kunci" size={30} color={PRAKTO.sub} />
                    <Text style={styles.statusTitle}>Sesi Belum Dibuka</Text>
                    <Text style={styles.statusDesc}>
                      Tunggu asprak membuka sesi praktikum. Status akan otomatis berubah secara real-time.
                    </Text>
                  </View>
                ) : sesi.status === 'ditutup' ? (
                  <View style={[styles.statusCard, styles.statusBad]}>
                    <Ikon nama="kunci" size={30} color={PRAKTO.red} />
                    <Text style={[styles.statusTitle, { color: PRAKTO.red }]}>
                      Sesi Sudah Ditutup
                    </Text>
                    <Text style={styles.statusDesc}>
                      Presensi tidak dapat dilakukan karena sesi praktikum telah ditutup oleh asprak.
                    </Text>
                  </View>
                ) : !validasi.lokasiValid ? (
                  <View style={[styles.statusCard, styles.statusBad]}>
                    <Ikon nama="peringatan" size={30} color={PRAKTO.red} />
                    <Text style={[styles.statusTitle, { color: PRAKTO.red }]}>
                      Syarat Lokasi Belum Terpenuhi
                    </Text>
                    <Text style={styles.statusDesc}>{validasi.pesanLokasi}</Text>
                  </View>
                ) : (
                  <View style={styles.submitWrap}>
                    <Pressable
                      onPress={() => setSetuju((v) => !v)}
                      style={styles.checkRowPressable}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: setuju }}
                    >
                      <View style={[styles.checkbox, setuju && styles.checkboxOn]}>
                        {setuju && <Text style={styles.checkMark}>✓</Text>}
                      </View>
                      <Text style={styles.checkText}>
                        Saya menyatakan hadir secara fisik dan mengikuti praktikum{' '}
                        {sesi.nama} di {lab?.nama ?? sesi.ruang}.
                      </Text>
                    </Pressable>

                    {!!errorMsg && (
                      <View style={styles.errBox}>
                        <Text style={styles.errText}>{errorMsg}</Text>
                      </View>
                    )}

                    <Pressable
                      onPress={() => void handleKirimPresensi()}
                      disabled={!setuju || submitting || !validasi.bolehPresensi}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.ctaBtn,
                        (!setuju || submitting || !validasi.bolehPresensi) &&
                          styles.ctaBtnDisabled,
                        pressed &&
                          setuju &&
                          !submitting && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                      ]}
                    >
                      <Ikon nama="presensi" size={18} color="#FFFFFF" />
                      <Text style={styles.ctaText}>
                        {submitting
                          ? 'Memproses Presensi...'
                          : 'Konfirmasi Presensi Sekarang'}
                      </Text>
                    </Pressable>
                  </View>
                )}

                <Pressable
                  onPress={() => router.push(`/praktikan/sesi/${sesi.id}` as never)}
                  style={styles.detailLinkBtn}
                >
                  <Text style={styles.detailLinkText}>Lihat Halaman Detail Sesi →</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </View>

      {sesi && (
        <ConfirmModal
          theme="light"
          visible={showSuccessModal}
          onClose={() => setShowSuccessModal(false)}
          ikon="centang"
          tone="success"
          title="Presensi Berhasil"
          message="Data kehadiran dan verifikasi lokasi laboratorium telah tersimpan."
          actions={
            <>
              <View style={styles.dRow}>
                <Text style={styles.dLabel}>Nama Praktikan</Text>
                <Text style={styles.dValue}>
                  {praktikan.nama} ({praktikan.nim ?? '-'})
                </Text>
              </View>
              <View style={styles.dRow}>
                <Text style={styles.dLabel}>Praktikum</Text>
                <Text style={styles.dValue}>{sesi.nama}</Text>
              </View>
              <View style={styles.dRow}>
                <Text style={styles.dLabel}>Kelas / Ruang</Text>
                <Text style={styles.dValue}>
                  {sesi.kelas} • {sesi.ruang}
                </Text>
              </View>
              {catatanHadir?.lokasi && (
                <View style={styles.dRow}>
                  <Text style={styles.dLabel}>Jarak Lokasi</Text>
                  <Text style={[styles.dValue, { color: PRAKTO.primary }]}>
                    {catatanHadir.lokasi.jarakMeter} m (Radius {catatanHadir.lokasi.radiusMeter} m)
                  </Text>
                </View>
              )}
              <View style={styles.dRow}>
                <Text style={styles.dLabel}>Waktu Kehadiran</Text>
                <Text style={[styles.dValue, { color: PRAKTO.primary }]}>
                  {catatanHadir?.waktuKehadiran ?? '-'} WIB
                </Text>
              </View>
              <View style={styles.dRow}>
                <Text style={styles.dLabel}>Status Ketepatan</Text>
                <Text
                  style={[
                    styles.dValue,
                    { color: catatanHadir?.terlambat ? PRAKTO.amber : PRAKTO.primary },
                  ]}
                >
                  {catatanHadir?.terlambat
                    ? `TERLAMBAT (+${catatanHadir.menitTerlambat ?? 1} menit)`
                    : 'TEPAT WAKTU'}
                </Text>
              </View>
              {catatanHadir?.terlambat && (
                <View style={styles.dRow}>
                  <Text style={styles.dLabel}>Tagihan Denda</Text>
                  <Text style={[styles.dValue, { color: PRAKTO.red }]}>
                    Tagihan dibuat (lihat menu Rekap)
                  </Text>
                </View>
              )}
              <Pressable
                onPress={() => setShowSuccessModal(false)}
                style={styles.ctaBtn}
              >
                <Text style={styles.ctaText}>Tutup</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowSuccessModal(false);
                  router.navigate('/praktikan/riwayat' as never);
                }}
                style={styles.ghostLinkBtn}
              >
                <Text style={styles.ghostLinkText}>Lihat Rekap & Tagihan</Text>
              </Pressable>
            </>
          }
        />
      )}
    </ScrollView>
  );
}

function CheckRow({
  judul,
  badge,
  tone,
}: {
  judul: string;
  badge: string;
  tone: 'ok' | 'warn' | 'bad' | 'loading';
}) {
  const color =
    tone === 'ok'
      ? PRAKTO.primary
      : tone === 'warn'
      ? PRAKTO.amber
      : tone === 'bad'
      ? PRAKTO.red
      : PRAKTO.sub;

  return (
    <View style={styles.checkRow}>
      <Ikon
        nama={tone === 'bad' ? 'peringatan' : 'centang'}
        size={18}
        color={color}
      />
      <Text style={styles.checkRowTitle}>{judul}</Text>
      {tone === 'loading' ? (
        <ActivityIndicator size="small" color={PRAKTO.primary} />
      ) : (
        <Text style={[styles.checkRowBadge, { color }]}>{badge}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 860, alignSelf: 'center', gap: 14 },
  topHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  topTitle: { fontSize: 20, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  topSub: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 1 },
  topBadge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  topBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  chipAktif: { backgroundColor: PRAKTO.primary, borderColor: PRAKTO.primary },
  chipBuka: { borderColor: PRAKTO.primary },
  chipText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.sub },
  chipTextAktif: { color: '#FFFFFF' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  sesiHeadBlock: { gap: 4 },
  metaLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  metaCode: {
    fontSize: 11.5,
    fontWeight: '800',
    color: PRAKTO.primary,
    fontFamily: PRAKTO.mono,
    letterSpacing: 0.4,
  },
  metaTime: {
    fontSize: 11.5,
    fontWeight: '700',
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
  },
  sesiTitle: { fontSize: 23, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.4 },
  sesiLoc: { fontSize: 13, color: PRAKTO.sub, lineHeight: 18 },
  noteBox: {
    marginTop: 6,
    backgroundColor: PRAKTO.amberSoft,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
    gap: 2,
  },
  noteLabel: { fontSize: 10.5, fontWeight: '800', color: PRAKTO.amber, letterSpacing: 0.5 },
  noteText: { fontSize: 12.5, color: '#5C3409', lineHeight: 18 },
  columns: { gap: 14 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  card: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  mapFrame: { position: 'relative' },
  mapBadgeRow: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 42,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  coordChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  coordChipText: { fontSize: 11, fontWeight: '700', color: PRAKTO.text, fontFamily: PRAKTO.mono },
  distChip: {
    backgroundColor: PRAKTO.primary,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  distChipText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF', fontFamily: PRAKTO.mono },
  gpsLockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  gpsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTitle: { fontSize: 14, fontWeight: '800', color: PRAKTO.text },
  gpsSub: { fontSize: 12, color: PRAKTO.sub, marginTop: 1 },
  kalibrasiBtn: {
    backgroundColor: PRAKTO.track,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  kalibrasiText: { fontSize: 12.5, fontWeight: '800', color: PRAKTO.text },
  rightCol: { gap: 12 },
  checkCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  checkRowTitle: { flex: 1, fontSize: 13.5, fontWeight: '600', color: PRAKTO.text },
  checkRowBadge: { fontSize: 11.5, fontWeight: '800', fontFamily: PRAKTO.mono, letterSpacing: 0.4 },
  hairline: { height: 1, backgroundColor: PRAKTO.border },
  permBox: {
    backgroundColor: PRAKTO.amberSoft,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: PRAKTO.amberBorder,
  },
  permText: { fontSize: 12.5, color: '#5C3409', lineHeight: 18 },
  permRow: { flexDirection: 'row', gap: 10 },
  permPrimary: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: PRAKTO.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permPrimaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  permOutline: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  permOutlineText: { color: PRAKTO.primary, fontSize: 13, fontWeight: '800' },
  statusCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  statusOk: { backgroundColor: PRAKTO.greenSoft, borderColor: PRAKTO.greenBorder },
  statusWarn: { backgroundColor: PRAKTO.amberSoft, borderColor: PRAKTO.amberBorder },
  statusBad: { backgroundColor: PRAKTO.redSoft, borderColor: PRAKTO.redBorder },
  statusTitle: { fontSize: 15.5, fontWeight: '800', color: PRAKTO.text, textAlign: 'center' },
  statusDesc: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center', lineHeight: 19 },
  statusBtns: { alignSelf: 'stretch', gap: 8, marginTop: 4 },
  submitWrap: { gap: 12 },
  checkRowPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: PRAKTO.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: PRAKTO.primary, borderColor: PRAKTO.primary },
  checkMark: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  checkText: { flex: 1, fontSize: 13, color: PRAKTO.text, lineHeight: 18 },
  errBox: {
    backgroundColor: PRAKTO.redSoft,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: PRAKTO.redBorder,
  },
  errText: { fontSize: 12.5, color: '#B91C1C', fontWeight: '600' },
  ctaBtn: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: PRAKTO.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  ctaBtnDisabled: { backgroundColor: '#90ABA0' },
  ctaText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  ghostLinkBtn: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostLinkText: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.primary },
  detailLinkBtn: { alignItems: 'center', paddingVertical: 6 },
  detailLinkText: { fontSize: 13, fontWeight: '700', color: PRAKTO.primary },
  dRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  dLabel: { fontSize: 13, color: PRAKTO.sub },
  dValue: { fontSize: 13, color: PRAKTO.text, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
});
