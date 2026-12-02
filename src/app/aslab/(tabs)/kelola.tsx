import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { FilterTabs, type FilterTabOption } from '../../../components/FilterTabs';
import { MAX_W } from '../../../constants/warna';
import { CatatanDendaPanel } from './denda';
import { DistribusiPanel } from './distribusi';
import { LaboratoriumPanel } from './laboratorium';

type KelolaSegment = 'lab' | 'distribusi' | 'denda';

const OPSI_SEGMEN_KELOLA: readonly FilterTabOption<KelolaSegment>[] = [
  { value: 'lab', label: 'Laboratorium' },
  { value: 'distribusi', label: 'Anggota & CSV' },
  { value: 'denda', label: 'Denda' },
];

function petakanParamKeSegmen(tab?: string): KelolaSegment {
  if (tab === 'distribusi') return 'distribusi';
  if (tab === 'denda') return 'denda';
  return 'lab';
}

/** Pusat Kelola Aslab: Laboratorium, Anggota & CSV, serta Catatan Denda dalam satu tab Prakto. */
export default function AslabKelola() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const targetSeg = petakanParamKeSegmen(tab);
  const [lastParam, setLastParam] = useState(tab);
  const [seg, setSeg] = useState<KelolaSegment>(targetSeg);

  if (tab !== lastParam) {
    setLastParam(tab);
    setSeg(targetSeg);
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 14 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Kelola Master Data</Text>
        <Text style={styles.subtitle}>
          Konfigurasi ruang lab, anggota & CSV, serta catatan denda praktikum
        </Text>

        <View style={styles.segWrap}>
          <FilterTabs
            options={OPSI_SEGMEN_KELOLA}
            value={seg}
            onChange={setSeg}
            variant="segmented"
            accessibilityLabel="Pilih bagian kelola laboratorium, anggota, atau denda"
          />
        </View>
      </View>

      <View style={styles.panelWrap}>
        {seg === 'lab' ? (
          <LaboratoriumPanel embedded />
        ) : seg === 'distribusi' ? (
          <DistribusiPanel embedded />
        ) : (
          <CatatanDendaPanel embedded />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
  },
  header: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: PRAKTO.sub,
  },
  segWrap: {
    marginTop: 10,
  },
  panelWrap: {
    flex: 1,
  },
});
