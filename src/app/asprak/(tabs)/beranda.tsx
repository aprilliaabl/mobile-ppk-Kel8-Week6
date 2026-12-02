import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { EmptyState } from '../../../components/EmptyState';
import { FilterTabs, type FilterTabOption } from '../../../components/FilterTabs';
import { FormSesi } from '../../../components/FormSesi';
import { Ikon } from '../../../components/Ikon';
import { SessionCard } from '../../../components/SessionCard';
import { ErrorState, LoadingState } from '../../../components/StateView';
import type { DataSesi, Sesi } from '../../../constants/types';
import { useAsprakClasses } from '../../../features/practical-session/hooks/useAsprakClasses';
import {
  dapatkanGridBulanWib,
  dapatkanMingguWib,
  ekstrakKomponenTanggalWib,
  formatRentangMingguWib,
  keKunciTanggalWib,
  LABEL_HARI_SENIN_AWAL,
  NAMA_BULAN_WIB,
  tambahHariWib,
} from '../../../features/practical-session/utils/asprakResponsibilityUtils';

type FilterStatus = 'semua' | Sesi['status'];

/** Jadwal Praktikum Asprak: hanya kelas & sesi tanggung jawabnya, kalender WIB, dan tambah sesi (FR-11). */
export default function AsprakBeranda() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    daftarSesi,
    daftarKelas,
    daftarLabTanggungJawab,
    daftarLabSemua,
    defaultPesertaPerKelas,
    dapatkanOpsiKelasUntukLab,
    meta,
    loading,
    error,
    belumAdaPenugasan,
    muatUlang,
    buatSesiBaru,
  } = useAsprakClasses();

  const [todayKey] = useState(() => keKunciTanggalWib(new Date()));
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [tampilkanSemua, setTampilkanSemua] = useState(true);
  const [filterKelas, setFilterKelas] = useState<string>('semua');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('semua');
  const [kalenderVisible, setKalenderVisible] = useState(false);
  const [modalMonth, setModalMonth] = useState(() => {
    const k = ekstrakKomponenTanggalWib(new Date());
    return { year: k.year, month: k.month };
  });
  const [tambahBuka, setTambahBuka] = useState(false);

  const weekDays = useMemo(() => dapatkanMingguWib(selectedDate), [selectedDate]);
  const selectedKey = keKunciTanggalWib(selectedDate);
  const selectedKomp = ekstrakKomponenTanggalWib(selectedDate);

  const labNamaMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const lab of daftarLabSemua) map[lab.id] = lab.nama;
    return map;
  }, [daftarLabSemua]);

  const opsiKelas: FilterTabOption<string>[] = useMemo(() => {
    const unik = Array.from(new Set(daftarKelas.map((k) => k.kelas))).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
    return [
      { value: 'semua', label: 'Semua kelas', badge: daftarSesi.length },
      ...unik.map((k) => ({
        value: k,
        label: k,
        badge: daftarSesi.filter((s) => s.kelas.trim().toUpperCase() === k).length,
      })),
    ];
  }, [daftarKelas, daftarSesi]);

  const sesiTerfilterKelas = useMemo(
    () =>
      filterKelas === 'semua'
        ? daftarSesi
        : daftarSesi.filter((s) => s.kelas.trim().toUpperCase() === filterKelas),
    [daftarSesi, filterKelas]
  );

  const sesiByDate = useMemo(() => {
    const map: Record<string, Sesi[]> = {};
    for (const item of sesiTerfilterKelas) {
      const key = keKunciTanggalWib(item.waktuMulai);
      if (!key) continue;
      (map[key] ??= []).push(item);
    }
    return map;
  }, [sesiTerfilterKelas]);

  const opsiStatus: FilterTabOption<FilterStatus>[] = useMemo(() => {
    const base = tampilkanSemua ? sesiTerfilterKelas : sesiByDate[selectedKey] ?? [];
    const hitung = (st: Sesi['status']) => base.filter((s) => s.status === st).length;
    return [
      { value: 'semua', label: 'Semua', badge: base.length },
      { value: 'dibuka', label: 'Dibuka', badge: hitung('dibuka') },
      { value: 'belum_dibuka', label: 'Mendatang', badge: hitung('belum_dibuka') },
      { value: 'ditutup', label: 'Selesai', badge: hitung('ditutup') },
    ];
  }, [sesiTerfilterKelas, sesiByDate, selectedKey, tampilkanSemua]);

  const daftarTampil = useMemo(() => {
    const base = tampilkanSemua ? sesiTerfilterKelas : sesiByDate[selectedKey] ?? [];
    return filterStatus === 'semua' ? base : base.filter((s) => s.status === filterStatus);
  }, [filterStatus, sesiByDate, selectedKey, sesiTerfilterKelas, tampilkanSemua]);

  const monthGrid = useMemo(
    () => dapatkanGridBulanWib(modalMonth.year, modalMonth.month),
    [modalMonth.year, modalMonth.month]
  );

  const geserMinggu = (delta: number) => {
    setTampilkanSemua(false);
    setSelectedDate((prev) => tambahHariWib(prev, delta * 7));
  };

  const geserBulanModal = (delta: number) => {
    setModalMonth((prev) => {
      const total = prev.year * 12 + prev.month + delta;
      return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
    });
  };

  const bukaSesi = useCallback((s: Sesi) => router.push(`/asprak/sesi/${s.id}`), [router]);

  const simpanSesiBaru = useCallback(
    async (data: DataSesi) => {
      await buatSesiBaru(data);
    },
    [buatSesiBaru]
  );

  const header = (
    <View style={styles.inner}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Jadwal Praktikum</Text>
          <Text style={styles.pageSub}>Minggu ini • {formatRentangMingguWib(weekDays)} (WIB)</Text>
        </View>
        <Pressable
          onPress={() => {
            setModalMonth({ year: selectedKomp.year, month: selectedKomp.month });
            setKalenderVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Buka kalender bulanan"
          style={styles.iconBtn}
        >
          <Ikon nama="jadwal" size={18} color={PRAKTO.primary} />
        </Pressable>
        <Pressable
          onPress={() => setTambahBuka(true)}
          disabled={belumAdaPenugasan || loading}
          accessibilityRole="button"
          accessibilityLabel="Tambah sesi praktikum"
          style={({ pressed }) => [
            styles.addBtn,
            (belumAdaPenugasan || loading) && { opacity: 0.4 },
            pressed && { opacity: 0.9 },
          ]}
        >
          <Ikon nama="plus" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {meta.dariCache && !loading && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            Koneksi terputus. Menampilkan jadwal tersimpan; perubahan akan disinkronkan otomatis.
          </Text>
        </View>
      )}

      {opsiKelas.length > 2 && (
        <FilterTabs
          variant="pills"
          options={opsiKelas}
          value={filterKelas}
          onChange={setFilterKelas}
          accessibilityLabel="Filter kelas"
        />
      )}

      <View style={styles.stripHeader}>
        <View style={styles.weekNav}>
          <Pressable onPress={() => geserMinggu(-1)} hitSlop={8} style={styles.navArrow}>
            <Ikon nama="kembali" size={15} color={PRAKTO.sub} />
          </Pressable>
          <Text style={styles.monthLabel}>
            {NAMA_BULAN_WIB[selectedKomp.month]} {selectedKomp.year}
          </Text>
          <Pressable onPress={() => geserMinggu(1)} hitSlop={8} style={styles.navArrow}>
            <Ikon nama="panah" size={15} color={PRAKTO.sub} />
          </Pressable>
        </View>
        <Pressable
          onPress={() => setTampilkanSemua((v) => !v)}
          accessibilityRole="button"
          style={[styles.allChip, tampilkanSemua && styles.allChipActive]}
        >
          <Text style={[styles.allChipText, tampilkanSemua && styles.allChipTextActive]}>
            {tampilkanSemua ? `Semua tanggal (${sesiTerfilterKelas.length})` : 'Filter tanggal'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.weekStrip}>
        {weekDays.map((d) => {
          const selected = !tampilkanSemua && d.dateKey === selectedKey;
          const isToday = d.dateKey === todayKey;
          const items = sesiByDate[d.dateKey] ?? [];
          const hasOpen = items.some((x) => x.status === 'dibuka');
          return (
            <Pressable
              key={d.dateKey}
              onPress={() => {
                setSelectedDate(d.date);
                setTampilkanSemua(false);
              }}
              accessibilityRole="button"
              style={[
                styles.dayCell,
                selected && styles.dayCellSelected,
                !selected && isToday && styles.dayCellToday,
              ]}
            >
              <Text style={[styles.dayName, selected && { color: '#D1FAE5' }]}>
                {LABEL_HARI_SENIN_AWAL[d.dayIndexMonZero]}
              </Text>
              <Text style={[styles.dayNum, selected && { color: '#FFFFFF' }]}>
                {String(d.dayOfMonth).padStart(2, '0')}
              </Text>
              <View
                style={[
                  styles.dayDot,
                  items.length === 0 && { opacity: 0 },
                  items.length > 0 && {
                    backgroundColor: selected ? '#FFFFFF' : hasOpen ? PRAKTO.primary : PRAKTO.amber,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      <FilterTabs
        options={opsiStatus}
        value={filterStatus}
        onChange={setFilterStatus}
        accessibilityLabel="Filter status sesi"
      />
    </View>
  );

  const kosong = error ? (
    <ErrorState pesan={error} onCoba={muatUlang} />
  ) : loading ? (
    <LoadingState teks="Memuat jadwal praktikum..." />
  ) : belumAdaPenugasan ? (
    <EmptyState
      ikon="kunci"
      judul="Belum ada penugasan laboratorium"
      deskripsi="Kamu belum ditugaskan sebagai Asprak di laboratorium mana pun, sehingga belum ada jadwal yang dapat dikelola."
    />
  ) : (
    <EmptyState
      ikon="kosong"
      judul={tampilkanSemua ? 'Belum ada sesi' : 'Tidak ada sesi pada tanggal ini'}
      deskripsi="Pilih tanggal/filter lain, atau ketuk tombol + untuk menambah sesi baru pada kelas tanggung jawabmu."
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <FlatList
        data={loading || error ? [] : daftarTampil}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 114 },
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 12 }}
        ListEmptyComponent={<View style={styles.inner}>{kosong}</View>}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <View style={styles.inner}>
            <SessionCard
              sesi={item}
              namaLokasi={labNamaMap[item.laboratoriumId ?? '']}
              tertundaSinkron={meta.tertundaIds.has(item.id)}
              onPress={bukaSesi}
            />
          </View>
        )}
      />

      <Modal
        visible={kalenderVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setKalenderVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setKalenderVisible(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>Pilih Tanggal (WIB)</Text>
              <Pressable onPress={() => setKalenderVisible(false)} hitSlop={8}>
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.modalMonthNav}>
              <Pressable onPress={() => geserBulanModal(-1)} hitSlop={10} style={styles.navArrow}>
                <Ikon nama="kembali" size={16} color={PRAKTO.primary} />
              </Pressable>
              <Text style={styles.modalMonthTitle}>
                {NAMA_BULAN_WIB[modalMonth.month]} {modalMonth.year}
              </Text>
              <Pressable onPress={() => geserBulanModal(1)} hitSlop={10} style={styles.navArrow}>
                <Ikon nama="panah" size={16} color={PRAKTO.primary} />
              </Pressable>
            </View>
            <View style={styles.weekdayRow}>
              {LABEL_HARI_SENIN_AWAL.map((h) => (
                <Text key={h} style={styles.weekdayText}>
                  {h}
                </Text>
              ))}
            </View>
            <View style={styles.monthGrid}>
              {monthGrid.map((d) => {
                const inMonth = d.month === modalMonth.month;
                const isSelected = d.dateKey === selectedKey;
                const count = sesiByDate[d.dateKey]?.length ?? 0;
                return (
                  <Pressable
                    key={d.dateKey}
                    onPress={() => {
                      setSelectedDate(d.date);
                      setTampilkanSemua(false);
                      setKalenderVisible(false);
                    }}
                    style={[styles.gridCell, isSelected && styles.gridCellActive]}
                  >
                    <Text
                      style={[
                        styles.gridNum,
                        !inMonth && { color: PRAKTO.muted, opacity: 0.45 },
                        isSelected && { color: '#FFFFFF', fontWeight: '800' },
                      ]}
                    >
                      {d.dayOfMonth}
                    </Text>
                    <View
                      style={[
                        styles.gridDot,
                        count === 0 && { opacity: 0 },
                        count > 0 && { backgroundColor: isSelected ? '#FFFFFF' : PRAKTO.primary },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalFooter}>
              <Pressable
                onPress={() => {
                  const now = new Date();
                  const k = ekstrakKomponenTanggalWib(now);
                  setSelectedDate(now);
                  setModalMonth({ year: k.year, month: k.month });
                  setTampilkanSemua(false);
                  setKalenderVisible(false);
                }}
                style={styles.todayBtn}
              >
                <Text style={styles.todayBtnText}>Hari Ini</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setTampilkanSemua(true);
                  setKalenderVisible(false);
                }}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>Semua Sesi</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <FormSesi
        visible={tambahBuka}
        onClose={() => setTambahBuka(false)}
        allowedLaboratoriumList={daftarLabTanggungJawab}
        getKelasOptionsForLab={dapatkanOpsiKelasUntukLab}
        defaultPesertaPerKelas={defaultPesertaPerKelas}
        onSubmit={simpanSesiBaru}
      />
    </View>
  );
}

function Separator() {
  return <View style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.3 },
  pageSub: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: PRAKTO.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineBanner: {
    backgroundColor: PRAKTO.amberSoft,
    borderColor: PRAKTO.amberBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
  },
  offlineText: { fontSize: 12.5, color: PRAKTO.amber, fontWeight: '600', lineHeight: 18 },
  stripHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  weekNav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navArrow: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.text },
  allChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  allChipActive: { backgroundColor: PRAKTO.emeraldSoft, borderColor: PRAKTO.greenBorder },
  allChipText: { fontSize: 11.5, fontWeight: '700', color: PRAKTO.sub },
  allChipTextActive: { color: PRAKTO.primary },
  weekStrip: { flexDirection: 'row', gap: 6 },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 3,
  },
  dayCellSelected: { backgroundColor: PRAKTO.primary, borderColor: PRAKTO.primary },
  dayCellToday: { borderColor: PRAKTO.primary },
  dayName: { fontSize: 10, fontWeight: '700', color: PRAKTO.sub },
  dayNum: { fontSize: 15, fontWeight: '800', color: PRAKTO.text },
  dayDot: { width: 5, height: 5, borderRadius: 2.5 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 31, 26, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 12,
  },
  modalTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: PRAKTO.text },
  modalClose: { fontSize: 16, color: PRAKTO.sub, fontWeight: '700' },
  modalMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  modalMonthTitle: { fontSize: 15, fontWeight: '800', color: PRAKTO.primary },
  weekdayRow: { flexDirection: 'row' },
  weekdayText: { flex: 1, textAlign: 'center', fontSize: 10.5, fontWeight: '700', color: PRAKTO.muted },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 2,
  },
  gridCellActive: { backgroundColor: PRAKTO.primary },
  gridNum: { fontSize: 13.5, fontWeight: '600', color: PRAKTO.text },
  gridDot: { width: 5, height: 5, borderRadius: 2.5 },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  todayBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: PRAKTO.emeraldSoft },
  todayBtnText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.primary },
  closeBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: PRAKTO.track },
  closeBtnText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.text },
});
