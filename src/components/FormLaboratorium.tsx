import { useState } from 'react';
import {
  KeyboardTypeOptions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
// Ganti import SafeAreaView ke react-native-safe-area-context
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { DropdownSelect } from './DropdownSelect';
import { Ikon } from './Ikon';
import { PetaPilihLokasi } from './PetaPilihLokasi';
import { PRESET_LABORATORIUM } from '../constants/masterData';
import type { DataLaboratorium, Laboratorium } from '../constants/types';
import { W } from '../constants/warna';

interface Props {
  visible: boolean;
  onClose: () => void;
  laboratorium?: Laboratorium;
  onSubmit: (data: DataLaboratorium) => Promise<void>;
}

interface FormValues {
  nama: string;
  kode: string;
  gedung: string;
  lantai: string;
  latitude: string;
  longitude: string;
  radius: string;
  gracePeriodMinutes: string;
  deskripsi: string;
  mataKuliah: string;
}

export function FormLaboratorium({ visible, onClose, laboratorium, onSubmit }: Props) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [wasVisible, setWasVisible] = useState(false);
  const [presetKode, setPresetKode] = useState('');

  const [form, setForm] = useState<FormValues>({
    nama: '',
    kode: '',
    gedung: '',
    lantai: '2',
    latitude: '-7.0482375',
    longitude: '110.440765625',
    radius: '25',
    gracePeriodMinutes: '15',
    deskripsi: '',
    mataKuliah: '',
  });

  if (visible && !wasVisible) {
    setWasVisible(true);
    setErrorMsg(null);
    setLoading(false);
    if (laboratorium) {
      const match = PRESET_LABORATORIUM.find(
        (p) => p.kode === laboratorium.kode || p.nama.toLowerCase() === laboratorium.nama.toLowerCase()
      );
      setPresetKode(match ? match.kode : 'MANUAL');
      setForm({
        nama: laboratorium.nama,
        kode: laboratorium.kode,
        gedung: laboratorium.gedung,
        lantai: String(laboratorium.lantai ?? 1),
        latitude: String(laboratorium.latitude),
        longitude: String(laboratorium.longitude),
        radius: String(laboratorium.radius ?? 25),
        gracePeriodMinutes: String(laboratorium.gracePeriodMinutes ?? 15),
        deskripsi: laboratorium.deskripsi ?? '',
        mataKuliah: laboratorium.mataKuliah ?? '',
      });
    } else {
      setPresetKode('');
      setForm({
        nama: '',
        kode: '',
        gedung: '',
        lantai: '2',
        latitude: '-7.0482375',
        longitude: '110.440765625',
        radius: '25',
        gracePeriodMinutes: '15',
        deskripsi: '',
        mataKuliah: '',
      });
    }
  } else if (!visible && wasVisible) {
    setWasVisible(false);
  }

  const pilihPreset = (val: string) => {
    setPresetKode(val);
    setErrorMsg(null);
    if (val === 'MANUAL' || !val) return;
    const preset = PRESET_LABORATORIUM.find((p) => p.kode === val);
    if (!preset) return;
    setForm((prev) => ({
      ...prev,
      nama: preset.nama,
      kode: preset.kode,
      gedung: preset.gedung,
      lantai: String(preset.lantai),
      latitude: String(preset.latitude),
      longitude: String(preset.longitude),
      radius: String(preset.radius),
      gracePeriodMinutes: String(preset.gracePeriodMinutes),
      deskripsi: preset.deskripsi,
    }));
  };

  const opsiPresetLab = [
    ...PRESET_LABORATORIUM.map((p) => ({
      value: p.kode,
      label: p.nama,
      subtitle: `${p.gedung} • Lt. ${p.lantai}`,
    })),
    {
      value: 'MANUAL',
      label: 'Input Manual / Lab Lainnya',
      subtitle: 'Isi nama, gedung, lantai, dan koordinat sendiri',
    },
  ];

  const setVal = (k: keyof FormValues) => (val: string) => {
    setForm((p) => ({ ...p, [k]: val }));
    if (errorMsg) setErrorMsg(null);
  };

  const simpan = async () => {
    const namaTrim = form.nama.trim();
    const kodeTrim = form.kode.trim().toUpperCase();
    const gedungTrim = form.gedung.trim();
    const latNum = parseFloat(form.latitude.replace(',', '.'));
    const lonNum = parseFloat(form.longitude.replace(',', '.'));
    const radNum = parseFloat(form.radius.replace(',', '.'));
    const graceNum = parseInt(form.gracePeriodMinutes, 10);

    if (!namaTrim) { setErrorMsg('Nama laboratorium wajib diisi.'); return; }
    if (!kodeTrim) { setErrorMsg('Kode laboratorium wajib diisi (mis. LAB-01).'); return; }
    if (!gedungTrim) { setErrorMsg('Nama gedung/lokasi wajib diisi.'); return; }
    if (isNaN(latNum) || latNum < -90 || latNum > 90) { setErrorMsg('Latitude harus berupa angka antara -90 dan 90.'); return; }
    if (isNaN(lonNum) || lonNum < -180 || lonNum > 180) { setErrorMsg('Longitude harus berupa angka antara -180 dan 180.'); return; }
    if (isNaN(radNum) || radNum <= 0 || radNum > 1000) { setErrorMsg('Radius presensi harus lebih dari 0 dan maksimal 1000 meter.'); return; }
    if (isNaN(graceNum) || graceNum < 0 || graceNum > 120) { setErrorMsg('Grace period harus berupa angka 0–120 menit.'); return; }

    try {
      setLoading(true);
      setErrorMsg(null);

      const payload: DataLaboratorium = {
        nama: namaTrim,
        kode: kodeTrim,
        gedung: gedungTrim,
        lantai: parseInt(form.lantai, 10) || 1,
        latitude: latNum,
        longitude: lonNum,
        radius: radNum,
        gracePeriodMinutes: graceNum,
        deskripsi: form.deskripsi.trim() || undefined,
        mataKuliah: form.mataKuliah.trim() || undefined,
      };

      await onSubmit(payload);
      onClose();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Gagal menyimpan laboratorium.');
    } finally {
      setLoading(false);
    }
  };

  const Field = ({
    k,
    label,
    placeholder,
    keyboard,
  }: {
    k: keyof FormValues;
    label: string;
    placeholder: string;
    keyboard?: KeyboardTypeOptions;
  }) => (
    <View style={{ flex: 1 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={form[k]}
        onChangeText={setVal(k)}
        placeholder={placeholder}
        placeholderTextColor={W.sub}
        keyboardType={keyboard}
        autoCapitalize={k === 'kode' ? 'characters' : 'none'}
        style={styles.input}
      />
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button">
            <Ikon nama="panah" size={20} color={W.text} />
          </Pressable>
          <Text style={styles.headerTitle}>
            {laboratorium ? 'Ubah Laboratorium' : 'Tambah Laboratorium'}
          </Text>
          <View style={styles.spacer} /> 
          {/* Comment dihapus dari sini agar tidak memicu error text */}
        </View>

        {/* ISI FORM */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView
            contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            <DropdownSelect
              label="Pilih Lokasi Laboratorium (Preset Resmi)"
              value={presetKode}
              placeholder="Pilih Lab Informatika B / C / D / Dekanat FSM..."
              options={opsiPresetLab}
              onChange={pilihPreset}
              hint="Memilih preset otomatis mengisi nama, kode, gedung, lantai, dan koordinat."
              theme="light"
            />

            {Field({ k: 'nama', label: 'Nama Laboratorium', placeholder: 'Lab Informatika B' })}

            <View style={styles.row}>
              {Field({ k: 'kode', label: 'Kode Lab', placeholder: 'LAB-KOM-1' })}
              {Field({ k: 'lantai', label: 'Lantai', placeholder: '1', keyboard: 'number-pad' })}
            </View>

            {Field({ k: 'gedung', label: 'Nama Gedung', placeholder: 'Gedung E FSM UNDIP' })}

            {presetKode === 'MANUAL' && (() => {
              const latParsed = parseFloat(form.latitude.replace(',', '.'));
              const lngParsed = parseFloat(form.longitude.replace(',', '.'));
              const radParsed = parseFloat(form.radius.replace(',', '.'));
              return (
                <PetaPilihLokasi
                  latitude={Number.isFinite(latParsed) ? latParsed : -7.0482375}
                  longitude={Number.isFinite(lngParsed) ? lngParsed : 110.440765625}
                  radius={Number.isFinite(radParsed) && radParsed > 0 ? radParsed : 25}
                  label={form.nama.trim() || 'Titik Lab Baru'}
                  onPick={(lat, lng) => {
                    setForm((prev) => ({
                      ...prev,
                      latitude: lat.toFixed(6),
                      longitude: lng.toFixed(6),
                    }));
                    if (errorMsg) setErrorMsg(null);
                  }}
                />
              );
            })()}

            <View style={styles.row}>
              {Field({
                k: 'latitude',
                label: 'Latitude',
                placeholder: '-7.048237',
                keyboard: 'numbers-and-punctuation',
              })}
              {Field({
                k: 'longitude',
                label: 'Longitude',
                placeholder: '110.440766',
                keyboard: 'numbers-and-punctuation',
              })}
            </View>

            <Text style={styles.seksi}>KONFIGURASI OPERASIONAL</Text>
            {Field({
              k: 'radius',
              label: 'Cakupan Lokasi Presensi / Radius (Meter)',
              placeholder: '25',
              keyboard: 'numeric',
            })}

            {Field({
              k: 'gracePeriodMinutes',
              label: 'Grace Period Keterlambatan (Menit)',
              placeholder: '15',
              keyboard: 'numeric',
            })}

            <Text style={styles.seksi}>INFORMASI TAMBAHAN</Text>
            {Field({ k: 'mataKuliah', label: 'Mata Kuliah', placeholder: 'Basis Data' })}
            {Field({ k: 'deskripsi', label: 'Deskripsi', placeholder: 'Keterangan singkat laboratorium' })}

            {!!errorMsg && <Text style={styles.error}>{errorMsg}</Text>}

            <View style={{ gap: 10, marginTop: 20 }}>
              <Button
                label={loading ? 'Menyimpan...' : 'Simpan Laboratorium'}
                onPress={simpan}
                disabled={loading}
              />
              <Button label="Batal" variant="ghost" onPress={onClose} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: W.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: W.card,
    borderBottomWidth: 1,
    borderBottomColor: W.line,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: W.cardAlt,
    transform: [{ rotate: '180deg' }],
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: W.text,
  },
  spacer: {
    width: 40,
  },
  row: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 13, fontWeight: '700', color: W.text, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: W.cardAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: W.text,
    backgroundColor: W.bg,
  },
  seksi: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, color: W.sub, marginTop: 8 },
  error: { fontSize: 13, color: W.red, fontWeight: '600' },
});