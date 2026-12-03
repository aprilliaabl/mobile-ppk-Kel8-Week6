export interface PresetLaboratorium {
  kode: string;
  nama: string;
  gedung: string;
  lantai: number;
  latitude: number;
  longitude: number;
  radius: number;
  gracePeriodMinutes: number;
  deskripsi: string;
  plusCode: string;
}

/**
 * Master data 4 lokasi laboratorium resmi Departemen Informatika FSM UNDIP.
 * Lab B, C, dan D berada di Gedung E Lt. 2 dengan offset visual ~5m agar marker tidak saling bertumpuk di peta.
 */
export const PRESET_LABORATORIUM: PresetLaboratorium[] = [
  {
    kode: 'LAB-INFORMATIKA-B',
    nama: 'Lab Informatika B',
    gedung: 'Gedung E FSM UNDIP',
    lantai: 2,
    latitude: -7.0482375,
    longitude: 110.44072,
    radius: 25,
    gracePeriodMinutes: 15,
    plusCode: '6P4GXC2R+P82',
    deskripsi: 'Lab Informatika B - Gedung E FSM UNDIP Lantai 2',
  },
  {
    kode: 'LAB-INFORMATIKA-C',
    nama: 'Lab Informatika C',
    gedung: 'Gedung E FSM UNDIP',
    lantai: 2,
    latitude: -7.0482375,
    longitude: 110.440765625,
    radius: 25,
    gracePeriodMinutes: 15,
    plusCode: '6P4GXC2R+P82',
    deskripsi: 'Lab Informatika C - Gedung E FSM UNDIP Lantai 2',
  },
  {
    kode: 'LAB-INFORMATIKA-D',
    nama: 'Lab Informatika D',
    gedung: 'Gedung E FSM UNDIP',
    lantai: 2,
    latitude: -7.0482375,
    longitude: 110.440811,
    radius: 25,
    gracePeriodMinutes: 15,
    plusCode: '6P4GXC2R+P82',
    deskripsi: 'Lab Informatika D - Gedung E FSM UNDIP Lantai 2',
  },
  {
    kode: 'DEKANAT-FSM',
    nama: 'Dekanat FSM UNDIP',
    gedung: 'Gedung Dekanat FSM UNDIP',
    lantai: 5,
    latitude: -7.0490375,
    longitude: 110.441484375,
    radius: 30,
    gracePeriodMinutes: 15,
    plusCode: '6P4GXC2R+9HQ',
    deskripsi: 'Dekanat FSM UNDIP Lantai 5',
  },
];

export const DAFTAR_KELAS = [
  'IF-A',
  'IF-B',
  'IF-C',
  'IF-D',
  'IF-E',
  'IF-2A',
  'IF-2B',
  'IF-2C',
  'IF-2D',
] as const;

export const OPSI_KELAS = DAFTAR_KELAS.map((k) => ({
  value: k,
  label: k,
}));
