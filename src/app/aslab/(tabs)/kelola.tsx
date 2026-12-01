import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { MAX_W } from '../../../constants/warna';
import { DistribusiPanel } from './distribusi';
import { LaboratoriumPanel } from './laboratorium';

/** Pusat Kelola Master Data Aslab: Laboratorium & Anggota/CSV dalam satu tab Prakto. */
export default function AslabKelola() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const targetSeg = tab === 'distribusi' ? 'distribusi' : 'lab';
  const [lastParam, setLastParam] = useState(tab);
  const [seg, setSeg] = useState<'lab' | 'distribusi'>(targetSeg);

  if (tab !== lastParam) {
    setLastParam(tab);
    setSeg(targetSeg);
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 14 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Kelola Master Data</Text>
        <Text style={styles.subtitle}>Konfigurasi ruang lab, geofence, kelas, & anggota</Text>

        <View style={styles.segBar}>
          <Pressable
            onPress={() => setSeg('lab')}
            accessibilityRole="button"
            style={[styles.segItem, seg === 'lab' && styles.segActive]}
          >
            <Text style={[styles.segText, seg === 'lab' && styles.segTextActive]}>Laboratorium</Text>
          </Pressable>
          <Pressable
            onPress={() => setSeg('distribusi')}
            accessibilityRole="button"
            style={[styles.segItem, seg === 'distribusi' && styles.segActive]}
          >
            <Text style={[styles.segText, seg === 'distribusi' && styles.segTextActive]}>Anggota & CSV</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.panelWrap}>
        {seg === 'lab' ? <LaboratoriumPanel embedded /> : <DistribusiPanel embedded />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  header: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 4,
  },
  title: { fontSize: 22, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: PRAKTO.sub },
  segBar: {
    flexDirection: 'row',
    backgroundColor: PRAKTO.track,
    borderRadius: 14,
    padding: 4,
    marginTop: 10,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  segItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segActive: { backgroundColor: PRAKTO.primary },
  segText: { fontSize: 13, fontWeight: '700', color: PRAKTO.sub },
  segTextActive: { color: '#FFFFFF', fontWeight: '800' },
  panelWrap: { flex: 1 },
});
