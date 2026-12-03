import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { Sesi } from '../constants/types';
import { W } from '../constants/warna';
import {
  bukaSesiAsprak,
  tutupSesiAsprak,
} from '../features/practical-session/services/sessionAttendanceService';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { ConfirmActionModal } from './ConfirmActionModal';

export interface KontrolSesiProps {
  sesi: Sesi;
  mode?: 'ganda' | 'tunggal';
  /** Jumlah praktikan yang sudah tercatat hadir (dari useAttendance) untuk pesan konfirmasi. */
  jumlahHadir?: number;
  /** Total praktikan kelas (dari useAttendance) untuk pesan konfirmasi. */
  totalPeserta?: number;
}

/**
 * FR-12: Tombol Buka/Tutup sesi dengan validasi transisi status (`belum_dibuka -> dibuka -> ditutup`),
 * bottom sheet catatan saat membuka sesi, dan modal konfirmasi sebelum menutup sesi.
 */
export function KontrolSesi({
  sesi,
  mode = 'ganda',
  jumlahHadir = 0,
  totalPeserta,
}: KontrolSesiProps) {
  const [bukaOpen, setBukaOpen] = useState(false);
  const [tutupOpen, setTutupOpen] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [proses, setProses] = useState<'buka' | 'tutup' | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);

  const totalTampil = totalPeserta ?? sesi.jumlahPeserta;

  const pesanError = (e: unknown) =>
    e instanceof Error ? e.message : 'Terjadi gangguan. Periksa koneksi lalu coba lagi.';

  const mulaiBuka = () => {
    setGagal(null);
    setBukaOpen(true);
  };

  const mulaiTutup = () => {
    setGagal(null);
    setTutupOpen(true);
  };

  const konfirmasiBuka = async () => {
    if (proses) return;
    setProses('buka');
    setGagal(null);
    try {
      await bukaSesiAsprak(sesi.id, catatan);
      setCatatan('');
      setBukaOpen(false);
    } catch (e) {
      setGagal(pesanError(e));
    } finally {
      setProses(null);
    }
  };

  const konfirmasiTutup = async () => {
    if (proses) return;
    setProses('tutup');
    setGagal(null);
    try {
      await tutupSesiAsprak(sesi.id);
      setTutupOpen(false);
    } catch (e) {
      setGagal(pesanError(e));
    } finally {
      setProses(null);
    }
  };

  const tombolBuka = (
    <View style={{ flex: 1 }}>
      <Button
        label={sesi.status === 'dibuka' ? 'Sesi Sedang Dibuka' : 'Buka Sesi'}
        variant="success"
        onPress={mulaiBuka}
        disabled={sesi.status !== 'belum_dibuka'}
      />
    </View>
  );

  const tombolTutup = (
    <View style={{ flex: 1 }}>
      <Button
        label={sesi.status === 'ditutup' ? 'Sesi Telah Ditutup' : 'Tutup Sesi'}
        variant="danger"
        onPress={mulaiTutup}
        disabled={sesi.status !== 'dibuka'}
      />
    </View>
  );

  return (
    <>
      {mode === 'ganda' ? (
        <View style={styles.row}>
          {tombolBuka}
          {tombolTutup}
        </View>
      ) : sesi.status === 'belum_dibuka' ? (
        tombolBuka
      ) : (
        tombolTutup
      )}

      <BottomSheet
        visible={bukaOpen}
        onClose={() => {
          if (!proses) setBukaOpen(false);
        }}
        title="Buka sesi praktikum?"
        theme="light"
      >
        <Text style={styles.desc}>
          {sesi.nama} • Kelas {sesi.kelas}. Setelah dibuka, praktikan dapat langsung melakukan
          presensi dan perubahan status akan tersinkronisasi secara real-time.
        </Text>
        <View>
          <Text style={styles.label}>Catatan untuk praktikan (opsional)</Text>
          <TextInput
            value={catatan}
            onChangeText={setCatatan}
            placeholder="Contoh: Bawa laptop dan modul 5"
            placeholderTextColor={W.sub}
            style={styles.input}
            multiline
            maxLength={120}
          />
        </View>
        {!!gagal && <Text style={styles.error}>{gagal}</Text>}
        <Button
          label={proses === 'buka' ? 'Membuka...' : 'Ya, buka sesi'}
          variant="success"
          onPress={konfirmasiBuka}
          disabled={proses !== null}
        />
        <Button
          label="Batal"
          variant="ghost"
          onPress={() => setBukaOpen(false)}
          disabled={proses !== null}
        />
      </BottomSheet>

      <ConfirmActionModal
        visible={tutupOpen}
        onClose={() => setTutupOpen(false)}
        onConfirm={konfirmasiTutup}
        ikon="kunci"
        tone="danger"
        title="Tutup sesi praktikum?"
        message={`${jumlahHadir} dari ${totalTampil} praktikan sudah tercatat hadir. Setelah ditutup, sesi tidak dapat dibuka kembali, praktikan tidak dapat presensi lagi, dan praktikan tanpa izin berstatus Alfa.`}
        confirmLabel="Ya, tutup sesi"
        loading={proses === 'tutup'}
        errorMessage={gagal}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  desc: { fontSize: 14, color: W.sub, lineHeight: 20, marginTop: -6 },
  label: { fontSize: 13, fontWeight: '700', color: W.text, marginBottom: 6 },
  error: { fontSize: 13, color: W.red, fontWeight: '600' },
  input: {
    minHeight: 72,
    borderWidth: 1.5,
    borderColor: W.cardAlt,
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: W.text,
    textAlignVertical: 'top',
    backgroundColor: W.bg,
  },
});
