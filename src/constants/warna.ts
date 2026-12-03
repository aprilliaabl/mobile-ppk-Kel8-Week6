/** Palet editorial Prakto (warm alabaster, pure white cards, forest emerald accent). */
export const W = {
  bg: '#F8FAF7',
  card: '#FFFFFF',
  cardAlt: '#EDF1EE',
  text: '#141F1A',
  sub: '#5A6660',
  line: '#DCE3DE',
  green: '#15803D',
  greenSoft: '#E7F4EC',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  blue: '#144D37',
  blueSoft: 'rgba(20, 77, 55, 0.10)',
  amber: '#9A5B13',
  graySoft: '#EDF1EE',
  gray: '#5A6660',
} as const;

/** Lebar konten maksimum untuk laptop. HP dan tablet otomatis lebih sempit. */
export const MAX_W = 1000;

const AVATAR = ['#3B82F6', '#EC4899', '#10B981', '#8B5CF6', '#F59E0B', '#14B8A6', '#EF4444'];
export function warnaAvatar(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR[h % AVATAR.length];
}
