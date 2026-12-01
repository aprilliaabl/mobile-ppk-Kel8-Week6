import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PRAKTO } from '../../../components/AuthShell';
import { PetaLaboratoriumView } from '../../../components/PetaLaboratoriumView';

export default function PetaPraktikanScreen() {
  return (
    <View style={styles.container}>
      <PetaLaboratoriumView theme="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
  },
});
