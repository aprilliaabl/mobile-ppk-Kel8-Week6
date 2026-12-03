
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '../../../components/BottomSheet';
import { Button } from '../../../components/Button';
import { DropdownSelect } from '../../../components/DropdownSelect';
import { EmptyState } from '../../../components/EmptyState';
import { HeaderCard, StatBox } from '../../../components/HeaderCard';
import { LoadingState } from '../../../components/StateView';
import { unduhTemplat, pilihFileCSV } from '../../../constants/csvFile';
import { OPSI_KELAS } from '../../../constants/masterData';
import {
  bacaBarisImpor,
  buatLabBulk,
  keluarkanAnggota,
  KOLOM,
  muatSemuaUser,
  pesanGalat,
  pindahkanAnggota,
  tambahAnggota,
  tambahAnggotaBulk,
  validasiSemua,
  type HasilBaris,
  type ImportRow,
  type JenisImpor,
  type ProfilUser,
} from '../../../constants/laboratoriumDistribution';
import { useLaboratoriumList } from '../../../constants/laboratoriumStore';
import type { Anggota, Laboratorium, Role } from '../../../constants/types';
import { MAX_W, W } from '../../../constants/warna';
import { useSemuaAnggota } from '../../../hooks/use-anggota';

type Mode = 'anggota' | 'impor';
type FilterImpor = 'semua' | 'bermasalah' | 'diterima';

const JENIS: { key: JenisImpor; label: string }[] = [
  { key: 'laboratorium', label: 'Laboratorium' },
  { key: 'praktikan', label: 'Praktikan' },
  { key: 'asprak', label: 'Asprak' },
];

export function DistribusiPanel({ embedded = false }: { embedded?: boolean }) {
  const insets = useSafeAreaInsets();
  const labs = useLaboratoriumList();
  const { anggota, loading, error } = useSemuaAnggota();
  const [mode, setMode] = useState<Mode>('anggota');
  const [users, setUsers] = useState<ProfilUser[]>([]);
  const [errUsers, setErrUsers] = useState<string | null>(null);

  const muatUser = useCallback(async () => {
    try {
      setUsers(await muatSemuaUser());
      setErrUsers(null);
    } catch (e) {
      setErrUsers(pesanGalat(e));
    }
  }, []);

  useEffect(() => {
    let aktif = true;
    muatSemuaUser()
      .then((list) => {
        if (!aktif) return;
        setUsers(list);
        setErrUsers(null);
      })
      .catch((e) => {
        if (!aktif) return;
        setErrUsers(pesanGalat(e));
      });
    return () => {
      aktif = false;
    };
  }, []);

  const jmlPraktikan = anggota.filter((a) => a.role === 'praktikan').length;
  const jmlAsprak = anggota.filter((a) => a.role === 'asprak').length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: W.bg }}
      contentContainerStyle={[
        styles.scroll,
        {
          paddingTop: embedded ? 8 : insets.top + 16,
          paddingBottom: insets.bottom + 114,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <HeaderCard
          badge="ASLAB"
          title="Anggota Laboratorium"
          subtitle="Kelola distribusi praktikan, asprak, dan impor CSV"
        >
          <View style={styles.stats}>
            <StatBox label="Lab" value={labs.length} />
            <StatBox label="Praktikan" value={jmlPraktikan} color={W.green} />
            <StatBox label="Asprak" value={jmlAsprak} color={W.blue} />
          </View>

          <View style={styles.segmentWrap}>
            <SegmentButton
              label="Daftar Anggota"
              aktif={mode === 'anggota'}
              onPress={() => setMode('anggota')}
            />
            <SegmentButton
              label="Impor CSV"
              aktif={mode === 'impor'}
              onPress={() => setMode('impor')}
            />
          </View>
        </HeaderCard>

        {!!errUsers && (
          <View style={styles.peringatan}>
            <Text style={styles.peringatanText}>{errUsers}</Text>
            <Button
              label="Muat ulang daftar akun"
              variant="outline"
              onPress={() => void muatUser()}
            />
          </View>
        )}

        {labs.length === 0 ? (
          <View style={styles.card}>
            <EmptyState
              ikon="lab"
              judul="Belum ada laboratorium"
              deskripsi="Buat laboratorium dulu di tab Lab, atau impor laboratorium lewat tab Impor CSV."
            />
            {mode === 'anggota' && (
              <Button
                label="Impor laboratorium dari CSV"
                onPress={() => setMode('impor')}
              />
            )}
          </View>
        ) : null}

        {mode === 'anggota' ? (
          loading ? (
            <LoadingState teks="Memuat anggota..." />
          ) : error ? (
            <View style={styles.peringatan}>
              <Text style={styles.peringatanText}>{error}</Text>
            </View>
          ) : (
            <PanelAnggota labs={labs} anggota={anggota} users={users} />
          )
        ) : (
          <PanelImpor
            labs={labs}
            anggota={anggota}
            users={users}
            onSelesai={muatUser}
          />
        )}
      </View>
    </ScrollView>
  );
}

export default function DistribusiAsisten() {
  return <DistribusiPanel />;
}

function PanelAnggota({
  labs,
  anggota,
  users,
}: {
  labs: Laboratorium[];
  anggota: Anggota[];
  users: ProfilUser[];
}) {
  const [labId, setLabId] = useState<string>('semua');
  const [role, setRole] = useState<'semua' | Role>('semua');
  const [cari, setCari] = useState('');
  const [tambahOpen, setTambahOpen] = useState(false);
  const [selected, setSelected] = useState<Anggota | null>(null);
  const [pindah, setPindah] = useState<Anggota | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const q = cari.trim().toLowerCase();

  const tampil = useMemo(
    () =>
      anggota
        .filter(
          (a) =>
            (labId === 'semua' || a.laboratoriumId === labId) &&
            (role === 'semua' || a.role === role)
        )
        .filter(
          (a) =>
            !q ||
            a.nama.toLowerCase().includes(q) ||
            a.nim.toLowerCase().includes(q)
        )
        .sort((a, b) => a.nama.localeCompare(b.nama)),
    [anggota, labId, role, q]
  );

  const opsiFilterLab = useMemo(
    () => [
      { value: 'semua', label: 'Semua Laboratorium' },
      ...labs.map((l) => ({
        value: l.id,
        label: l.kode ? `${l.kode} — ${l.nama}` : l.nama,
      })),
    ],
    [labs]
  );

  const keluarkan = async (a: Anggota) => {
    try {
      await keluarkanAnggota(a);
      setSelected(null);
      setPesan(`${a.nama} dikeluarkan dari laboratorium.`);
    } catch (e) {
      setPesan(pesanGalat(e));
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.judul}>Daftar Anggota</Text>
          <Text style={styles.sub}>
            {tampil.length} dari {anggota.length} anggota
          </Text>
        </View>
        <Button
          label="+ Tambah"
          onPress={() => setTambahOpen(true)}
          disabled={labs.length === 0}
        />
      </View>

      <TextInput
        value={cari}
        onChangeText={setCari}
        placeholder="Cari nama atau NIM..."
        placeholderTextColor={W.sub}
        style={styles.inputCompact}
      />

      <DropdownSelect
        label="Filter Laboratorium"
        value={labId}
        placeholder="Pilih laboratorium..."
        options={opsiFilterLab}
        onChange={setLabId}
        theme="light"
      />

      <View style={styles.segmentWrapCompact}>
        <SegmentButton label="Semua" aktif={role === 'semua'} onPress={() => setRole('semua')} compact />
        <SegmentButton label="Praktikan" aktif={role === 'praktikan'} onPress={() => setRole('praktikan')} compact />
        <SegmentButton label="Asprak" aktif={role === 'asprak'} onPress={() => setRole('asprak')} compact />
      </View>

      {!!pesan && <Text style={styles.info}>{pesan}</Text>}

      {tampil.length === 0 ? (
        <EmptyState
          ikon="grup"
          judul="Tidak ada anggota"
          deskripsi="Ubah filter pencarian atau tambahkan anggota baru."
        />
      ) : (
        <View style={styles.listWrap}>
          {tampil.map((a) => {
            const lab = labs.find((l) => l.id === a.laboratoriumId);
            const isAsprak = a.role === 'asprak';

            return (
              <Pressable
                key={a.id}
                onPress={() => setSelected(a)}
                style={({ pressed }) => [
                  styles.memberRow,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.memberHeader}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {a.nama}
                    </Text>
                    <View
                      style={[
                        styles.roleBadge,
                        {
                          backgroundColor: isAsprak
                            ? W.blueSoft
                            : `${W.green}18`,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleBadgeText,
                          { color: isAsprak ? W.blue : W.green },
                        ]}
                      >
                        {isAsprak ? 'ASPRAK' : 'PRAKTIKAN'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.memberMeta} numberOfLines={1}>
                    {a.nim}
                    {a.kelas ? ` • ${a.kelas}` : ''} •{' '}
                    {lab?.kode || lab?.nama || a.laboratoriumId}
                  </Text>
                </View>

                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <BottomSheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title="Detail Anggota"
        theme="light"
      >
        {selected && (
          <View style={{ gap: 14 }}>
            <View style={styles.detailBox}>
              <Text style={styles.detailNama}>{selected.nama}</Text>
              <Text style={styles.detailMeta}>NIM: {selected.nim}</Text>
              <Text style={styles.detailMeta}>
                Peran: {selected.role === 'asprak' ? 'Asprak' : 'Praktikan'}
                {selected.kelas ? ` • Kelas ${selected.kelas}` : ''}
              </Text>
              <Text style={styles.detailMeta}>
                Lab:{' '}
                {labs.find((l) => l.id === selected.laboratoriumId)?.nama ??
                  selected.laboratoriumId}
              </Text>
            </View>

            <Button
              label="Pindah Lab / Ubah Kelas"
              onPress={() => {
                const target = selected;
                setSelected(null);
                setPindah(target);
              }}
            />
            <Button
              label="Keluarkan dari Laboratorium"
              variant="outline"
              onPress={() => void keluarkan(selected)}
            />
            <Button
              label="Tutup"
              variant="ghost"
              onPress={() => setSelected(null)}
            />
          </View>
        )}
      </BottomSheet>

      <FormTambah
        visible={tambahOpen}
        onClose={() => setTambahOpen(false)}
        labs={labs}
        anggota={anggota}
        users={users}
      />

      <FormPindah
        anggota={pindah}
        onClose={() => setPindah(null)}
        labs={labs}
        semua={anggota}
      />
    </View>
  );
}

function FormTambah({
  visible,
  onClose,
  labs,
  anggota,
  users,
}: {
  visible: boolean;
  onClose: () => void;
  labs: Laboratorium[];
  anggota: Anggota[];
  users: ProfilUser[];
}) {
  const [cari, setCari] = useState('');
  const [user, setUser] = useState<ProfilUser | null>(null);
  const [labId, setLabId] = useState(labs[0]?.id ?? '');
  const [role, setRole] = useState<Role>('praktikan');
  const [kelas, setKelas] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);

    if (visible) {
      setCari('');
      setUser(null);
      setLabId(labs[0]?.id ?? '');
      setRole('praktikan');
      setKelas('');
      setGalat(null);
    }
  }

  const q = cari.trim().toLowerCase();

  const hasil =
    q.length < 2 || user
      ? []
      : users
          .filter(
            (u) =>
              u.nim.toLowerCase().includes(q) ||
              u.nama.toLowerCase().includes(q)
          )
          .slice(0, 5);

  const simpan = async () => {
    const lab = labs.find((l) => l.id === labId);

    if (!user) return setGalat('Pilih akun terlebih dahulu.');
    if (!lab) return setGalat('Pilih laboratorium.');

    if (role === 'praktikan' && !kelas.trim()) {
      return setGalat('Kelas wajib diisi untuk praktikan.');
    }

    setProses(true);
    setGalat(null);

    try {
      await tambahAnggota({ user, lab, role, kelas }, anggota);
      onClose();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Tambah anggota"
      theme="light"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 520 }}
        contentContainerStyle={{ gap: 12 }}
      >
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Cari akun (NIM atau nama)</Text>
          <TextInput
            value={cari}
            onChangeText={(t) => {
              setCari(t);
              setUser(null);
            }}
            placeholder="Ketik minimal 2 karakter..."
            placeholderTextColor={W.sub}
            style={styles.inputCompact}
            autoCapitalize="none"
          />

          {hasil.length > 0 && (
            <View style={styles.dropdownResult}>
              {hasil.map((u) => (
                <Pressable
                  key={u.uid}
                  onPress={() => {
                    setUser(u);
                    setCari(`${u.nim} - ${u.nama}`);
                  }}
                  style={styles.dropdownItem}
                >
                  <Text style={styles.memberName}>{u.nama}</Text>
                  <Text style={styles.memberMeta}>
                    {u.nim} • {u.roles.join(' & ')}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {q.length >= 2 && hasil.length === 0 && !user && (
            <Text style={styles.sub}>
              Tidak ada akun yang cocok. Pastikan yang bersangkutan sudah mendaftar.
            </Text>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Peran di laboratorium</Text>
          <View style={styles.segmentWrapCompact}>
            <SegmentButton label="Praktikan" aktif={role === 'praktikan'} onPress={() => setRole('praktikan')} compact />
            <SegmentButton label="Asprak" aktif={role === 'asprak'} onPress={() => setRole('asprak')} compact />
          </View>
        </View>

        <DropdownSelect
          label={`Kelas ${role === 'praktikan' ? '(wajib)' : '(opsional)'}`}
          value={kelas}
          placeholder="Pilih kelas IF-..."
          options={OPSI_KELAS}
          onChange={setKelas}
          allowClear={role !== 'praktikan'}
          clearLabel="Kosongkan kelas"
          theme="light"
        />

        {!!galat && <Text style={styles.galat}>{galat}</Text>}

        <Button
          label={proses ? 'Menyimpan...' : 'Simpan'}
          onPress={simpan}
          disabled={proses}
        />
        <Button label="Batal" variant="ghost" onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

function FormPindah({
  anggota,
  onClose,
  labs,
  semua,
}: {
  anggota: Anggota | null;
  onClose: () => void;
  labs: Laboratorium[];
  semua: Anggota[];
}) {
  const [tujuan, setTujuan] = useState('');
  const [kelas, setKelas] = useState(anggota?.kelas ?? '');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [prevAnggota, setPrevAnggota] = useState<Anggota | null>(anggota);

  if (anggota !== prevAnggota) {
    setPrevAnggota(anggota);

    if (anggota) {
      setTujuan(anggota.laboratoriumId);
      setKelas(anggota.kelas);
      setGalat(null);
    }
  }

  const opsiKelasPindah =
    kelas && !OPSI_KELAS.some((o) => o.value === kelas)
      ? [{ value: kelas, label: `${kelas} (tersimpan)` }, ...OPSI_KELAS]
      : OPSI_KELAS;

  const simpan = async () => {
    const lab = labs.find((l) => l.id === tujuan);

    if (!anggota || !lab) {
      return setGalat('Pilih laboratorium tujuan.');
    }

    setProses(true);
    setGalat(null);

    try {
      await pindahkanAnggota(anggota, lab, kelas, semua);
      onClose();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <BottomSheet
      visible={!!anggota}
      onClose={onClose}
      title={`Pindahkan ${anggota?.nama ?? ''}`}
      theme="light"
    >
      <Text style={styles.label}>Laboratorium tujuan</Text>

      <View style={styles.chips}>
        {labs
          .filter((l) => l.id !== anggota?.laboratoriumId)
          .map((l) => (
            <Chip
              key={l.id}
              label={l.kode || l.nama}
              aktif={tujuan === l.id}
              onPress={() => setTujuan(l.id)}
            />
          ))}
      </View>

      <DropdownSelect
        label="Kelas di laboratorium tujuan"
        value={kelas}
        placeholder="Pilih kelas IF-..."
        options={opsiKelasPindah}
        onChange={setKelas}
        allowClear={anggota?.role !== 'praktikan'}
        clearLabel="Kosongkan kelas"
        theme="light"
      />

      {!!galat && <Text style={styles.galat}>{galat}</Text>}

      <Button
        label={proses ? 'Memindahkan...' : 'Pindahkan'}
        onPress={simpan}
        disabled={proses}
      />
      <Button label="Batal" variant="ghost" onPress={onClose} />
    </BottomSheet>
  );
}

function PanelImpor({
  labs,
  anggota,
  users,
  onSelesai,
}: {
  labs: Laboratorium[];
  anggota: Anggota[];
  users: ProfilUser[];
  onSelesai: () => void;
}) {
  const [jenis, setJenis] = useState<JenisImpor>('praktikan');
  const [mataKuliah, setMataKuliah] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [filterImpor, setFilterImpor] = useState<FilterImpor>('semua');
  const [namaFile, setNamaFile] = useState<string | null>(null);
  const [edit, setEdit] = useState<ImportRow | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilBaris[] | null>(null);
  const [proses, setProses] = useState(false);

  const konteks = useMemo(
    () => ({ labs, anggota, users }),
    [labs, anggota, users]
  );

  const ganti = (j: JenisImpor) => {
    setJenis(j);
    setRows([]);
    setFilterImpor('semua');
    setNamaFile(null);
    setGalat(null);
    setHasil(null);
  };

  const unduh = async () => {
    setGalat(null);

    try {
      await unduhTemplat(jenis);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };

  const pilih = async () => {
    setGalat(null);
    setHasil(null);

    try {
      const f = await pilihFileCSV();
      if (!f) return;

      const baris = bacaBarisImpor(f.isi, jenis);
      setRows(validasiSemua(baris, jenis, konteks));
      setFilterImpor('semua');
      setNamaFile(f.nama);
    } catch (e) {
      setRows([]);
      setNamaFile(null);
      setGalat(pesanGalat(e));
    }
  };

  const ubahStatus = (id: string, status: ImportRow['status']) =>
    setRows((cur) =>
      cur.map((r) =>
        r.id === id && (status !== 'accepted' || r.errors.length === 0)
          ? { ...r, status }
          : r
      )
    );

  const simpanEdit = (baru: ImportRow) => {
    setRows((cur) =>
      validasiSemua(
        cur.map((r) =>
          r.id === baru.id ? { ...baru, status: 'review' } : r
        ),
        jenis,
        konteks
      )
    );
    setEdit(null);
  };

  const terimaSemuaValid = () =>
    setRows((cur) =>
      cur.map((r) =>
        r.status === 'review' && r.errors.length === 0
          ? { ...r, status: 'accepted' }
          : r
      )
    );

  const tolakSemuaError = () =>
    setRows((cur) =>
      cur.map((r) =>
        r.errors.length > 0 && r.status !== 'rejected'
          ? { ...r, status: 'rejected' }
          : r
      )
    );

  const diterima = rows.filter(
    (r) => r.status === 'accepted' && r.errors.length === 0
  ).length;

  const bermasalah = rows.filter(
    (r) => r.errors.length > 0 && r.status !== 'rejected'
  ).length;

  const rowsTampil = useMemo(() => {
    if (filterImpor === 'diterima') {
      return rows.filter((r) => r.status === 'accepted');
    }

    if (filterImpor === 'bermasalah') {
      return rows.filter(
        (r) => r.errors.length > 0 && r.status !== 'rejected'
      );
    }

    return rows;
  }, [rows, filterImpor]);

  const simpan = async () => {
    setGalat(null);
    setProses(true);

    try {
      const h =
        jenis === 'laboratorium'
          ? await buatLabBulk(rows, mataKuliah)
          : await tambahAnggotaBulk(rows, jenis, konteks);

      setHasil(h);

      const berhasil = new Set(
        h.filter((x) => x.ok).map((x) => x.rowId)
      );

      setRows((cur) =>
        validasiSemua(
          cur.filter((r) => !berhasil.has(r.id)),
          jenis,
          konteks
        )
      );

      onSelesai();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.judul}>Impor Massal (CSV)</Text>
      <Text style={styles.sub}>
        Unduh templat, isi data, lalu unggah file CSV untuk ditinjau sebelum disimpan.
      </Text>

      <View style={styles.segmentWrapCompact}>
        {JENIS.map((j) => (
          <SegmentButton
            key={j.key}
            label={j.label}
            aktif={jenis === j.key}
            onPress={() => ganti(j.key)}
            compact
          />
        ))}
      </View>

      <Button
        label={`Unduh templat ${JENIS.find((j) => j.key === jenis)!.label}`}
        variant="outline"
        onPress={() => void unduh()}
      />

      {jenis === 'laboratorium' && (
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>
            Mata kuliah (berlaku untuk semua lab di file)
          </Text>
          <TextInput
            value={mataKuliah}
            onChangeText={setMataKuliah}
            placeholder="Mis. Basis Data"
            placeholderTextColor={W.sub}
            style={styles.inputCompact}
          />
        </View>
      )}

      <Button
        label={namaFile ? `File: ${namaFile} (ganti)` : 'Pilih file CSV'}
        onPress={() => void pilih()}
      />

      {!!galat && <Text style={styles.galat}>{galat}</Text>}

      {rows.length > 0 && (
        <>
          <View style={styles.stats}>
            <StatBox label="Total" value={rows.length} />
            <StatBox label="Diterima" value={diterima} color={W.green} />
            <StatBox label="Bermasalah" value={bermasalah} color={W.red} />
          </View>

          <View style={styles.segmentWrapCompact}>
            <SegmentButton label={`Semua (${rows.length})`} aktif={filterImpor === 'semua'} onPress={() => setFilterImpor('semua')} compact />
            <SegmentButton label={`Error (${bermasalah})`} aktif={filterImpor === 'bermasalah'} onPress={() => setFilterImpor('bermasalah')} compact />
            <SegmentButton label={`Diterima (${diterima})`} aktif={filterImpor === 'diterima'} onPress={() => setFilterImpor('diterima')} compact />
          </View>

          <View style={styles.chipsHorizontal}>
            <MiniTombol label="Terima semua valid" onPress={terimaSemuaValid} />
            <MiniTombol label="Tolak semua error" bahaya onPress={tolakSemuaError} />
          </View>

          <View style={styles.listWrap}>
            {rowsTampil.map((r) => (
              <KartuBaris
                key={r.id}
                row={r}
                jenis={jenis}
                onEdit={() => setEdit(r)}
                onTerima={() => ubahStatus(r.id, 'accepted')}
                onTolak={() => ubahStatus(r.id, 'rejected')}
                onTinjau={() => ubahStatus(r.id, 'review')}
              />
            ))}
          </View>

          <Button
            label={proses ? 'Menyimpan...' : `Simpan ${diterima} baris yang diterima`}
            variant="success"
            onPress={() => void simpan()}
            disabled={
              proses ||
              diterima === 0 ||
              (jenis === 'laboratorium' && !mataKuliah.trim())
            }
          />

          {jenis === 'laboratorium' && !mataKuliah.trim() && (
            <Text style={styles.sub}>
              Isi mata kuliah terlebih dahulu untuk menyimpan.
            </Text>
          )}
        </>
      )}

      {hasil && (
        <View style={styles.hasil}>
          <Text style={styles.judul}>Hasil Penyimpanan</Text>
          <Text style={[styles.sub, { color: W.green, fontWeight: '700' }]}>
            {hasil.filter((h) => h.ok).length} baris berhasil disimpan
          </Text>

          {hasil
            .filter((h) => !h.ok)
            .map((h) => (
              <Text key={h.rowId} style={styles.galat}>
                Baris {h.rowId.replace('r', '')}: {h.message}
              </Text>
            ))}
        </View>
      )}

      <FormEditBaris
        row={edit}
        jenis={jenis}
        onClose={() => setEdit(null)}
        onSimpan={simpanEdit}
      />
    </View>
  );
}

function KartuBaris({
  row,
  jenis,
  onEdit,
  onTerima,
  onTolak,
  onTinjau,
}: {
  row: ImportRow;
  jenis: JenisImpor;
  onEdit: () => void;
  onTerima: () => void;
  onTolak: () => void;
  onTinjau: () => void;
}) {
  const warna =
    row.status === 'accepted'
      ? W.green
      : row.status === 'rejected'
        ? W.red
        : row.errors.length > 0
          ? W.amber
          : W.blue;

  const label =
    row.status === 'accepted'
      ? 'DITERIMA'
      : row.status === 'rejected'
        ? 'DITOLAK'
        : row.errors.length > 0
          ? 'ERROR'
          : 'TINJAU';

  const utama =
    jenis === 'laboratorium'
      ? `${row.values.kode || '(kode kosong)'} • ${row.values.nama || '-'}`
      : `${row.values.nim || '(NIM kosong)'} • ${row.values.nama || '-'}`;

  const ringkas = KOLOM[jenis]
    .filter(
      (k) =>
        !['kode', 'nim', 'nama'].includes(k.key) && row.values[k.key]
    )
    .map((k) => `${k.label}: ${row.values[k.key]}`)
    .join(' • ');

  return (
    <View style={[styles.importRow, { borderLeftColor: warna }]}>
      <View style={styles.rowBetween}>
        <Text style={[styles.memberName, { flex: 1 }]} numberOfLines={1}>
          #{row.rowNumber} {utama}
        </Text>
        <Text style={[styles.badge, { color: warna, backgroundColor: `${warna}20` }]}>
          {label}
        </Text>
      </View>

      {!!ringkas && (
        <Text style={styles.memberMeta} numberOfLines={2}>
          {ringkas}
        </Text>
      )}

      {row.errors.map((e) => (
        <Text key={e} style={styles.galat}>
          • {e}
        </Text>
      ))}

      {row.warnings.map((e) => (
        <Text key={e} style={styles.peringatanKecil}>
          • {e}
        </Text>
      ))}

      <View style={styles.importActions}>
        <MiniTombol label="Edit" onPress={onEdit} />
        {row.status !== 'accepted' && (
          <MiniTombol
            label="Terima"
            disabled={row.errors.length > 0}
            onPress={onTerima}
          />
        )}
        {row.status !== 'rejected' && (
          <MiniTombol label="Tolak" bahaya onPress={onTolak} />
        )}
        {row.status !== 'review' && (
          <MiniTombol label="Tinjau" onPress={onTinjau} />
        )}
      </View>
    </View>
  );
}

function FormEditBaris({
  row,
  jenis,
  onClose,
  onSimpan,
}: {
  row: ImportRow | null;
  jenis: JenisImpor;
  onClose: () => void;
  onSimpan: (r: ImportRow) => void;
}) {
  const [nilai, setNilai] = useState<Record<string, string>>({});

  useEffect(() => {
    if (row) {
      setNilai({ ...row.values });
    } else {
      setNilai({});
    }
  }, [row]);

  return (
    <BottomSheet
      visible={!!row}
      onClose={onClose}
      title={row ? `Edit baris ${row.rowNumber}` : 'Edit baris'}
      theme="light"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 460 }}
        contentContainerStyle={{ gap: 10 }}
      >
        {KOLOM[jenis].map((k) => (
          <View key={k.key} style={{ gap: 4 }}>
            <Text style={styles.label}>
              {k.label}
              {k.wajib ? ' *' : ''}
            </Text>
            <TextInput
              value={nilai[k.key] ?? ''}
              onChangeText={(t) =>
                setNilai((p) => ({ ...p, [k.key]: t }))
              }
              placeholderTextColor={W.sub}
              style={styles.inputCompact}
              autoCapitalize="none"
            />
          </View>
        ))}

        <Button
          label="Simpan perubahan"
          onPress={() =>
            row && onSimpan({ ...row, values: nilai })
          }
        />
        <Button label="Batal" variant="ghost" onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

function SegmentButton({
  label,
  aktif,
  onPress,
  compact,
}: {
  label: string;
  aktif: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.segmentBtn,
        compact && { paddingVertical: 6 },
        aktif && styles.segmentBtnAktif,
      ]}
    >
      <Text
        style={[
          styles.segmentText,
          compact && { fontSize: 12 },
          aktif && styles.segmentTextAktif,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function MiniTombol({
  label,
  onPress,
  bahaya,
  disabled,
}: {
  label: string;
  onPress: () => void;
  bahaya?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.mini,
        bahaya && { backgroundColor: W.redSoft },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={[styles.miniText, bahaya && { color: W.red }]}>
        {label}
      </Text>
    </Pressable>
  );
}

// Pastikan komponen Chip diimpor atau didefinisikan sesuai implementasi proyek.
const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, flexGrow: 1 },
  inner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', gap: 14 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  card: {
    backgroundColor: W.card,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: W.line,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  judul: { fontSize: 16, fontWeight: '800', color: W.text },
  sub: { fontSize: 12, color: W.sub, lineHeight: 17 },
  label: { fontSize: 13, fontWeight: '700', color: W.text },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: W.cardAlt,
    borderRadius: 12,
    padding: 4,
    marginTop: 12,
    gap: 4,
  },
  segmentWrapCompact: {
    flexDirection: 'row',
    backgroundColor: W.bg,
    borderRadius: 10,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: W.line,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnAktif: { backgroundColor: W.blue },
  segmentText: { fontSize: 13, fontWeight: '700', color: W.sub },
  segmentTextAktif: { color: '#FFFFFF' },
  inputCompact: {
    backgroundColor: W.bg,
    borderWidth: 1,
    borderColor: W.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: W.text,
  },
  listWrap: { gap: 8 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: W.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: W.line,
  },
  memberHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  memberName: { fontSize: 14, fontWeight: '700', color: W.text, flexShrink: 1 },
  memberMeta: { fontSize: 12, color: W.sub },
  roleBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  roleBadgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.4 },
  chevron: { fontSize: 20, fontWeight: '600', color: W.sub, paddingLeft: 4 },
  detailBox: {
    backgroundColor: W.bg,
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: W.line,
  },
  detailNama: { fontSize: 16, fontWeight: '800', color: W.text, marginBottom: 2 },
  detailMeta: { fontSize: 13, color: W.sub, lineHeight: 19 },
  dropdownResult: {
    borderWidth: 1,
    borderColor: W.line,
    borderRadius: 10,
    backgroundColor: W.bg,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: W.line,
  },
  importRow: {
    backgroundColor: W.bg,
    borderRadius: 12,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: W.line,
    borderLeftWidth: 4,
  },
  importActions: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  chipsHorizontal: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  mini: {
    backgroundColor: W.blueSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  miniText: { fontSize: 11, fontWeight: '800', color: W.blue },
  badge: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    overflow: 'hidden',
  },
  galat: { fontSize: 12, color: W.red, fontWeight: '600', lineHeight: 16 },
  peringatanKecil: { fontSize: 12, color: W.amber, lineHeight: 16 },
  info: { fontSize: 13, color: W.green, fontWeight: '600' },
  peringatan: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  peringatanText: {
    fontSize: 13,
    color: W.amber,
    fontWeight: '600',
    lineHeight: 18,
  },
  hasil: { backgroundColor: W.cardAlt, borderRadius: 14, padding: 14, gap: 6 },
});