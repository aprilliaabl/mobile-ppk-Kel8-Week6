import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { FormSesi } from '../../../components/FormSesi';
import { Ikon } from '../../../components/Ikon';
import { formatJamRentang } from '../../../constants/format';
import { tambahSesi, useSesiList } from '../../../constants/sesiStore';
import { Sesi } from '../../../constants/types';

const BULAN_NAMA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI_LABEL = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function sesiDateKey(s: Sesi): string {
  const d = new Date(s.waktuMulai);
  if (Number.isNaN(d.getTime())) return '';
  return toDateKey(d);
}

function getWeekDays(anchor: Date): Date[] {
  const day = anchor.getDay();
  const diffToMon = (day + 6) % 7;
  const mon = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diffToMon);
  return Array.from({ length: 7 }, (_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
}

function getMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  return Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
}

function pillStatus(status: Sesi['status']) {
  if (status === 'dibuka') {
    return { label: 'DIBUKA', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary, border: PRAKTO.greenBorder };
  }
  if (status === 'ditutup') {
    return { label: 'SELESAI', bg: PRAKTO.track, fg: PRAKTO.sub, border: PRAKTO.border };
  }
  return { label: 'MENDATANG', bg: PRAKTO.greenSoft, fg: PRAKTO.green, border: PRAKTO.greenBorder };
}

/** Jadwal Praktikum Asprak: strip mingguan, modal kalender penuh, filter semua sesi, & modal tambah sesi. */
export default function AsprakBeranda() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const sesi = useSesiList();

  const [today] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [tampilkanSemua, setTampilkanSemua] = useState(true);
  const [kalenderVisible, setKalenderVisible] = useState(false);
  const [modalMonth, setModalMonth] = useState(() => ({
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
  }));
  const [tambahBuka, setTambahBuka] = useState(false);

  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const selectedKey = toDateKey(selectedDate);

  const sesiByDate = useMemo(() => {
    const map: Record<string, Sesi[]> = {};
    for (const item of sesi) {
      const key = sesiDateKey(item);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(item);
    }
    return map;
  }, [sesi]);

  const daftarTampil = useMemo(() => {
    const base = tampilkanSemua ? [...sesi] : [...(sesiByDate[selectedKey] ?? [])];
    return base.sort((a, b) => {
      const rank = (st: Sesi['status']) => (st === 'dibuka' ? 0 : st === 'belum_dibuka' ? 1 : 2);
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return new Date(a.waktuMulai).getTime() - new Date(b.waktuMulai).getTime();
    });
  }, [sesi, sesiByDate, selectedKey, tampilkanSemua]);

  const monthGrid = useMemo(
    () => getMonthGrid(modalMonth.year, modalMonth.month),
    [modalMonth.year, modalMonth.month],
  );

  const rentangMinggu = useMemo(() => {
    const start = weekDays[0];
    const end = weekDays[6];
    if (!start || !end) return '';
    return `${start.getDate()} ${BULAN_SINGKAT[start.getMonth()]} — ${end.getDate()} ${BULAN_SINGKAT[end.getMonth()]} ${end.getFullYear()}`;
  }, [weekDays]);

  const geserMinggu = (delta: number) => {
    setTampilkanSemua(false);
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta * 7));
  };

  const geserBulanModal = (delta: number) => {
    setModalMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: PRAKTO.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 114 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          {/* Header + tombol tambah sesi */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle}>Jadwal Praktikum</Text>
              <Text style={styles.pageSub}>Minggu Ini • {rentangMinggu}</Text>
            </View>
            <Pressable
              onPress={() => {
                setModalMonth({ year: selectedDate.getFullYear(), month: selectedDate.getMonth() });
                setKalenderVisible(true);
              }}
              accessibilityRole="button"
              style={styles.iconBtn}
            >
              <Ikon nama="jadwal" size={18} color={PRAKTO.primary} />
            </Pressable>
            <Pressable
              onPress={() => setTambahBuka(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.9 }]}
            >
              <Ikon nama="plus" size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          {/* Navigasi strip mingguan & toggle semua sesi */}
          <View style={styles.stripHeader}>
            <View style={styles.weekNav}>
              <Pressable onPress={() => geserMinggu(-1)} hitSlop={8} style={styles.navArrow}>
                <Ikon nama="kembali" size={15} color={PRAKTO.sub} />
              </Pressable>
              <Text style={styles.monthLabel}>
                {BULAN_NAMA[selectedDate.getMonth()]} {selectedDate.getFullYear()}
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
                {tampilkanSemua ? `Semua (${sesi.length})` : 'Filter Tanggal'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.weekStrip}>
            {weekDays.map((d, idx) => {
              const key = toDateKey(d);
              const selected = !tampilkanSemua && key === selectedKey;
              const isToday = key === toDateKey(today);
              const items = sesiByDate[key] ?? [];
              const hasOpen = items.some((x) => x.status === 'dibuka');
              const hasAny = items.length > 0;

              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    setSelectedDate(d);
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
                    {HARI_LABEL[idx]}
                  </Text>
                  <Text style={[styles.dayNum, selected && { color: '#FFFFFF' }]}>
                    {String(d.getDate()).padStart(2, '0')}
                  </Text>
                  <View
                    style={[
                      styles.dayDot,
                      !hasAny && { opacity: 0 },
                      hasAny && {
                        backgroundColor: selected
                          ? '#FFFFFF'
                          : hasOpen
                            ? PRAKTO.primary
                            : PRAKTO.amber,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Daftar kartu sesi */}
          {daftarTampil.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ikon nama="kosong" size={26} color={PRAKTO.muted} />
              <Text style={styles.emptyTitle}>Tidak ada sesi pada tanggal ini</Text>
              <Text style={styles.emptySub}>
                Pilih tanggal lain, tampilkan semua sesi, atau ketuk tombol + untuk menambah sesi baru.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {daftarTampil.map((item) => {
                const p = pillStatus(item.status);
                const isOpen = item.status === 'dibuka';
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push(`/asprak/sesi/${item.id}`)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.sesiCard,
                      isOpen && styles.sesiCardOpen,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 5 }}>
                      <View style={styles.cardTopRow}>
                        <Text style={styles.jamMono}>
                          {formatJamRentang(item.waktuMulai, item.waktuSelesai)}
                        </Text>
                        <View style={[styles.pill, { backgroundColor: p.bg, borderColor: p.border }]}>
                          <Text style={[styles.pillText, { color: p.fg }]}>{p.label}</Text>
                        </View>
                      </View>
                      <Text style={styles.sesiTitle}>{item.nama}</Text>
                      <Text style={styles.sesiMeta}>
                        {item.kelas} • {item.ruang}
                      </Text>
                    </View>
                    <Ikon nama="panah" size={18} color={PRAKTO.muted} />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal Kalender Bulanan */}
      <Modal
        visible={kalenderVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setKalenderVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setKalenderVisible(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>Pilih Tanggal</Text>
              <Pressable onPress={() => setKalenderVisible(false)} hitSlop={8}>
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.modalMonthNav}>
              <Pressable onPress={() => geserBulanModal(-1)} hitSlop={10} style={styles.navArrow}>
                <Ikon nama="kembali" size={16} color={PRAKTO.primary} />
              </Pressable>
              <Text style={styles.modalMonthTitle}>
                {BULAN_NAMA[modalMonth.month]} {modalMonth.year}
              </Text>
              <Pressable onPress={() => geserBulanModal(1)} hitSlop={10} style={styles.navArrow}>
                <Ikon nama="panah" size={16} color={PRAKTO.primary} />
              </Pressable>
            </View>

            <View style={styles.weekdayRow}>
              {HARI_LABEL.map((h) => (
                <Text key={h} style={styles.weekdayText}>
                  {h}
                </Text>
              ))}
            </View>

            <View style={styles.monthGrid}>
              {monthGrid.map((d) => {
                const key = toDateKey(d);
                const inMonth = d.getMonth() === modalMonth.month;
                const isSelected = key === selectedKey;
                const count = sesiByDate[key]?.length ?? 0;

                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setSelectedDate(d);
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
                      {d.getDate()}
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
                  setSelectedDate(now);
                  setModalMonth({ year: now.getFullYear(), month: now.getMonth() });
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
        onSubmit={async (data) => {
          await tambahSesi(data);
        }}
      />
    </View>
  );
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
  stripHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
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
  allChipActive: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderColor: PRAKTO.greenBorder,
  },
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
  dayCellSelected: {
    backgroundColor: PRAKTO.primary,
    borderColor: PRAKTO.primary,
  },
  dayCellToday: {
    borderColor: PRAKTO.primary,
  },
  dayName: { fontSize: 10, fontWeight: '700', color: PRAKTO.sub },
  dayNum: { fontSize: 15, fontWeight: '800', color: PRAKTO.text },
  dayDot: { width: 5, height: 5, borderRadius: 2.5 },
  list: { gap: 10 },
  sesiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRAKTO.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  sesiCardOpen: {
    borderLeftWidth: 4,
    borderLeftColor: PRAKTO.primary,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  jamMono: { fontSize: 12, fontFamily: PRAKTO.mono, color: PRAKTO.primary, fontWeight: '600' },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  sesiTitle: { fontSize: 15.5, fontWeight: '800', color: PRAKTO.text },
  sesiMeta: { fontSize: 12.5, color: PRAKTO.sub },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '700', color: PRAKTO.text },
  emptySub: { fontSize: 12.5, color: PRAKTO.sub, textAlign: 'center', lineHeight: 18 },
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
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: PRAKTO.emeraldSoft,
  },
  todayBtnText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.primary },
  closeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: PRAKTO.track,
  },
  closeBtnText: { fontSize: 12.5, fontWeight: '700', color: PRAKTO.text },
});
