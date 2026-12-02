import { Redirect } from 'expo-router';

/**
 * Mengarahkan rute lama `/aslab/keuangan` ke segmen Denda pada tab Kelola
 * agar seluruh pengelolaan catatan denda dan ringkasan keuangan terpusat di satu tempat.
 */
export default function AslabFinancialRedirectScreen() {
  return <Redirect href={'/aslab/(tabs)/kelola?tab=denda' as never} />;
}
