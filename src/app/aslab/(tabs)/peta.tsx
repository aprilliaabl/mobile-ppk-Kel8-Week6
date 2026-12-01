import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { PetaLaboratoriumView } from '../../../components/PetaLaboratoriumView';

/** Peta lokasi semua laboratorium di area kampus untuk Aslab. */
export default function AslabPeta() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg, paddingBottom: insets.bottom + 84 }}>
      <PetaLaboratoriumView theme="light" />
    </View>
  );
}
