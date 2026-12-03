import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../../components/AuthShell';
import { Ikon } from '../../../components/Ikon';
import { formatJamRentang } from '../../../constants/format';
import { cekIzinSesi, useRiwayatIzinPraktikan } from '../../../constants/izinStore';
import {
  cariLaboratoriumSesi,
  useLaboratoriumList,
} from '../../../constants/laboratorium';
import {
  cekSudahPresensi,
  useRiwayatPraktikan,
} from '../../../constants/presensiStore';
import { useSesiPraktikan } from '../../../constants/sesiStore';
import type { Sesi } from '../../../constants/types';
import { useCurrentUser } from '../../../hooks/use-current-user';

const HARI_PENUH = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const BULAN_PENUH = [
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
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function sesiDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return toDateKey(d);
}

function startOfMondayWeek(d: Date): Date {
  const res = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = res.getDay(); // 0=Min .. 6=Sab
  const diff = day === 0 ? -6 : 1 - day;
  res.setDate(res.getDate() + diff);
  return res;
}

function getWeekDays(anchor: Date): Date[] {
  const monday = startOfMondayWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return dt;
  });
}

function getMonthGrid(year: number, month: number): { date: Date; inMonth: boolean }[] {
  const first = new Date(year, month, 1);
  const start = startOfMondayWeek(first);
  const last = new Date(year, month + 1, 0);
  const lastDay = last.getDay(); // 0=Min .. 6=Sab
  const trailing = lastDay === 0 ? 0 : 7 - lastDay;
  const totalDays =
    Math.round((last.getTime() - start.getTime()) / 86400000) + 1 + trailing;
  const cellsCount = totalDays <= 35 ? 35 : 42;

  return Array.from({ length: cellsCount }, (_, i) => {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return {
      date: dt,
      inMonth: dt.getMonth() === month && dt.getFullYear() === year,
    };
  });
}

function dotColorForDay(list: Sesi[] | undefined, isSelected: boolean): string | null {
  if (!list || list.length === 0) return null;
  if (isSelected) return '#FFFFFF';
  if (list.some((s) => s.status === 'dibuka')) return PRAKTO.green;
  if (list.some((s) => s.status === 'belum_dibuka')) return PRAKTO.primary;
  return PRAKTO.amber;
}

function formatHariLengkap(d: Date): string {
  return `${HARI_PENUH[d.getDay()]}, ${d.getDate()} ${BULAN_PENUH[d.getMonth()]} ${d.getFullYear()}`;
}

/** Jadwal Praktikum Praktikan: week strip 7 hari + penanda praktikum + modal kalender penuh. */
export default function JadwalPraktikan() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const praktikan = useCurrentUser('praktikan');
  const sesiList = useSesiPraktikan(praktikan);
  const daftarLab = useLaboratoriumList();
  useRiwayatPraktikan(praktikan.id);
  useRiwayatIzinPraktikan(praktikan.id);

  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [modalMonth, setModalMonth] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }));

  const selectedKey = toDateKey(selectedDate);
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);

  const sesiByDate = useMemo(() => {
    const map = new Map<string, Sesi[]>();
    const sorted = [...sesiList].sort((a, b) => a.waktuMulai.localeCompare(b.waktuMulai));
    for (const s of sorted) {
      const key = sesiDateKey(s.waktuMulai);
      if (!key) continue;
      const arr = map.get(key) ?? [];
      arr.push(s);
      map.set(key, arr);
    }
    return map;
  }, [sesiList]);

  const sesiHariIni = sesiByDate.get(selectedKey) ?? [];

  const monthSessionCount = useMemo(() => {
    const y = selectedDate.getFullYear();
    const m = selectedDate.getMonth();
    let count = 0;
    for (const s of sesiList) {
      const d = new Date(s.waktuMulai);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() === y && d.getMonth() === m) {
        count += 1;
      }
    }
    return count;
  }, [sesiList, selectedDate]);

  const quickDates = useMemo(() => {
    const seen = new Set<string>();
    const out: { key: string; date: Date; label: string }[] = [];
    const sorted = [...sesiList].sort((a, b) => a.waktuMulai.localeCompare(b.waktuMulai));
    for (const s of sorted) {
      const d = new Date(s.waktuMulai);
      if (Number.isNaN(d.getTime())) continue;
      const k = toDateKey(d);
      if (seen.has(k) || k === selectedKey) continue;
      seen.add(k);
      out.push({
        key: k,
        date: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
        label: `${HARI_PENDEK[(d.getDay() + 6) % 7]}, ${d.getDate()} ${BULAN_PENDEK[d.getMonth()]}`,
      });
      if (out.length >= 4) break;
    }
    return out;
  }, [sesiList, selectedKey]);

  const gridCells = useMemo(
    () => getMonthGrid(modalMonth.year, modalMonth.month),
    [modalMonth]
  );

  const geserMinggu = (deltaHari: number) => {
    setSelectedDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + deltaHari)
    );
  };

  const bukaKalenderPenuh = () => {
    setModalMonth({
      year: selectedDate.getFullYear(),
      month: selectedDate.getMonth(),
    });
    setCalendarOpen(true);
  };

  const geserBulanModal = (delta: number) => {
    setModalMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 114 },
        ]}
      >
        <View style={styles.inner}>
          {/* Header Halaman */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle}>Jadwal Praktikum</Text>
              <Text style={styles.pageSub}>
                Pilih tanggal untuk melihat sesi kelasmu
              </Text>
            </View>
            <View style={styles.monthCountPill}>
              <Text style={styles.monthCountText}>{monthSessionCount} Sesi</Text>
            </View>
          </View>

          {/* Week Strip 7 Hari */}
          <View style={styles.weekCard}>
            <View style={styles.weekNavRow}>
              <Pressable
                onPress={() => geserMinggu(-7)}
                accessibilityRole="button"
                accessibilityLabel="Minggu sebelumnya"
                hitSlop={8}
                style={({ pressed }) => [styles.navArrowBtn, pressed && { opacity: 0.6 }]}
              >
                <Ikon nama="kembali" size={18} color={PRAKTO.primary} />
              </Pressable>

              <Pressable
                onPress={bukaKalenderPenuh}
                accessibilityRole="button"
                style={({ pressed }) => [styles.monthBtn, pressed && { opacity: 0.75 }]}
              >
                <Text style={styles.monthTitle}>
                  {BULAN_PENUH[selectedDate.getMonth()]} {selectedDate.getFullYear()}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => geserMinggu(7)}
                accessibilityRole="button"
                accessibilityLabel="Minggu berikutnya"
                hitSlop={8}
                style={({ pressed }) => [styles.navArrowBtn, pressed && { opacity: 0.6 }]}
              >
                <Ikon nama="panah" size={18} color={PRAKTO.primary} />
              </Pressable>

              <Pressable
                onPress={bukaKalenderPenuh}
                accessibilityRole="button"
                accessibilityLabel="Perluas kalender bulanan"
                style={({ pressed }) => [styles.expandBtn, pressed && { opacity: 0.75 }]}
              >
                <Ikon nama="expandKalender" size={18} color={PRAKTO.primary} />
              </Pressable>
            </View>

            <View style={styles.weekStrip}>
              {weekDays.map((day, idx) => {
                const key = toDateKey(day);
                const isSelected = key === selectedKey;
                const isToday = key === todayKey;
                const daySesi = sesiByDate.get(key);
                const dotColor = dotColorForDay(daySesi, isSelected);

                return (
                  <Pressable
                    key={key}
                    onPress={() => setSelectedDate(day)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.dayCol,
                      isToday && !isSelected && styles.dayColToday,
                      isSelected && styles.dayColSelected,
                      pressed && !isSelected && { opacity: 0.75 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayShort,
                        isToday && !isSelected && { color: PRAKTO.primary },
                        isSelected && { color: 'rgba(255,255,255,0.88)' },
                      ]}
                    >
                      {HARI_PENDEK[idx]}
                    </Text>
                    <Text
                      style={[
                        styles.dayNum,
                        isToday && !isSelected && { color: PRAKTO.primary },
                        isSelected && { color: '#FFFFFF' },
                      ]}
                    >
                      {day.getDate()}
                    </Text>
                    <View style={styles.dotSlot}>
                      {dotColor ? (
                        <View style={[styles.dayBar, { backgroundColor: dotColor }]} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Legenda Indikator */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: PRAKTO.green }]} />
                <Text style={styles.legendText}>Dibuka</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: PRAKTO.primary }]} />
                <Text style={styles.legendText}>Terjadwal</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: PRAKTO.amber }]} />
                <Text style={styles.legendText}>Selesai</Text>
              </View>
            </View>
          </View>

          {/* Header Tanggal Terpilih */}
          <View style={styles.selectedHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.selectedDateTitle}>{formatHariLengkap(selectedDate)}</Text>
              <Text style={styles.selectedDateSub}>
                {sesiHariIni.length > 0
                  ? `${sesiHariIni.length} sesi praktikum terjadwal`
                  : 'Tidak ada sesi praktikum'}
              </Text>
            </View>
            {selectedKey !== todayKey && (
              <Pressable
                onPress={() => setSelectedDate(new Date())}
                accessibilityRole="button"
                style={styles.todayChip}
              >
                <Text style={styles.todayChipText}>Hari Ini</Text>
              </Pressable>
            )}
          </View>

          {/* Daftar Sesi pada Tanggal Terpilih */}
          {sesiHariIni.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ikon nama="jadwal" size={26} color={PRAKTO.primary} />
              </View>
              <Text style={styles.emptyTitle}>Tidak ada jadwal di tanggal ini</Text>
              <Text style={styles.emptySub}>
                Ketuk tanggal yang memiliki garis hijau di bawah angkanya, atau buka kalender bulanan untuk melihat seluruh jadwal.
              </Text>
              {quickDates.length > 0 && (
                <View style={styles.quickWrap}>
                  <Text style={styles.quickLabel}>Tanggal dengan jadwal:</Text>
                  <View style={styles.quickChips}>
                    {quickDates.map((q) => (
                      <Pressable
                        key={q.key}
                        onPress={() => setSelectedDate(q.date)}
                        style={styles.quickChip}
                      >
                        <Text style={styles.quickChipText}>{q.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.sessionList}>
              {sesiHariIni.map((s) => {
                const lab = cariLaboratoriumSesi(s, daftarLab);
                const hadir = !!cekSudahPresensi(s.id, praktikan.id);
                const izin = cekIzinSesi(s.id, praktikan.id);
                const pill =
                  s.status === 'dibuka'
                    ? { label: 'DIBUKA', bg: PRAKTO.emeraldSoft, fg: PRAKTO.primary }
                    : s.status === 'belum_dibuka'
                    ? { label: 'MENDATANG', bg: PRAKTO.track, fg: PRAKTO.sub }
                    : { label: 'SELESAI', bg: PRAKTO.redSoft, fg: PRAKTO.red };

                return (
                  <View key={s.id} style={styles.sessionCard}>
                    <Pressable
                      onPress={() => router.push(`/praktikan/sesi/${s.id}` as never)}
                      accessibilityRole="button"
                      style={({ pressed }) => [{ gap: 6 }, pressed && { opacity: 0.86 }]}
                    >
                      <View style={styles.sessionTop}>
                        <Text style={styles.sessionTime}>
                          {formatJamRentang(s.waktuMulai, s.waktuSelesai)}
                        </Text>
                        <View style={styles.badgesRight}>
                          <View style={[styles.pill, { backgroundColor: pill.bg }]}>
                            <Text style={[styles.pillText, { color: pill.fg }]}>
                              {pill.label}
                            </Text>
                          </View>
                          {hadir && (
                            <View style={[styles.pill, { backgroundColor: PRAKTO.emeraldSoft }]}>
                              <Text style={[styles.pillText, { color: PRAKTO.primary }]}>
                                HADIR
                              </Text>
                            </View>
                          )}
                          {!hadir && izin && (
                            <View style={[styles.pill, { backgroundColor: PRAKTO.amberSoft }]}>
                              <Text style={[styles.pillText, { color: PRAKTO.amber }]}>
                                IZIN ({izin.status.toUpperCase()})
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <Text style={styles.sessionTitle}>{s.nama}</Text>
                      <Text style={styles.sessionMeta}>
                        {lab?.nama ?? s.ruang} • Kelas {s.kelas}
                        {lab ? ` • Radius ${lab.radius} m` : ''}
                      </Text>
                    </Pressable>

                    {s.status === 'dibuka' && !hadir && !izin && (
                      <View style={styles.sessionActions}>
                        <Pressable
                          onPress={() =>
                            router.push({
                              pathname: '/praktikan/presensi',
                              params: { sesiId: s.id },
                            } as never)
                          }
                          accessibilityRole="button"
                          style={styles.sessionPresensiBtn}
                        >
                          <Text style={styles.sessionPresensiText}>Presensi</Text>
                          <Ikon nama="panahKanan" size={14} color="#FFFFFF" />
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            router.push({
                              pathname: `/praktikan/sesi/${s.id}` as never,
                              params: { bukaIzin: '1' },
                            } as never)
                          }
                          accessibilityRole="button"
                          style={styles.sessionIzinBtn}
                        >
                          <Text style={styles.sessionIzinText}>Ajukan Izin</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal Kalender Penuh ("Pilih Tanggal") */}
      <Modal
        transparent
        visible={calendarOpen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setCalendarOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setCalendarOpen(false)}
            accessibilityLabel="Tutup kalender"
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <View style={styles.modalHeadLeft}>
                <View style={styles.modalIconBox}>
                  <Ikon nama="jadwal" size={18} color={PRAKTO.primary} />
                </View>
                <Text style={styles.modalTitle}>Pilih Tanggal</Text>
              </View>
              <Pressable
                onPress={() => setCalendarOpen(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.modalMonthNav}>
              <Pressable
                onPress={() => geserBulanModal(-1)}
                hitSlop={10}
                accessibilityRole="button"
                style={styles.modalArrowBtn}
              >
                <Ikon nama="kembali" size={18} color={PRAKTO.primary} />
              </Pressable>
              <Text style={styles.modalMonthLabel}>
                {BULAN_PENUH[modalMonth.month]} {modalMonth.year}
              </Text>
              <Pressable
                onPress={() => geserBulanModal(1)}
                hitSlop={10}
                accessibilityRole="button"
                style={styles.modalArrowBtn}
              >
                <Ikon nama="panah" size={18} color={PRAKTO.primary} />
              </Pressable>
            </View>

            <View style={styles.gridHeader}>
              {HARI_PENDEK.map((h) => (
                <Text key={h} style={styles.gridWeekday}>
                  {h}
                </Text>
              ))}
            </View>

            <View style={styles.gridWrap}>
              {gridCells.map((cell) => {
                const key = toDateKey(cell.date);
                const isSelected = key === selectedKey;
                const isToday = key === todayKey;
                const dotColor = dotColorForDay(sesiByDate.get(key), isSelected);

                return (
                  <View key={key} style={styles.gridCellSlot}>
                    <Pressable
                      onPress={() => {
                        setSelectedDate(cell.date);
                        setCalendarOpen(false);
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.gridCellBtn,
                        isToday && !isSelected && styles.gridCellToday,
                        isSelected && styles.gridCellSelected,
                        pressed && !isSelected && { opacity: 0.7 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.gridCellNum,
                          !cell.inMonth && { color: '#BCC6C0' },
                          isToday && !isSelected && { color: PRAKTO.primary },
                          isSelected && { color: '#FFFFFF' },
                        ]}
                      >
                        {cell.date.getDate()}
                      </Text>
                      <View style={styles.gridDotSlot}>
                        {dotColor ? (
                          <View
                            style={[styles.gridDot, { backgroundColor: dotColor }]}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={styles.modalFooter}>
              <Pressable
                onPress={() => {
                  const now = new Date();
                  setSelectedDate(now);
                  setCalendarOpen(false);
                }}
                style={styles.modalTodayBtn}
              >
                <Text style={styles.modalTodayText}>Hari Ini</Text>
              </Pressable>
              <Pressable
                onPress={() => setCalendarOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>Tutup</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PRAKTO.bg },
  scroll: { paddingHorizontal: 18, flexGrow: 1 },
  inner: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pageTitle: { fontSize: 24, fontWeight: '800', color: PRAKTO.text, letterSpacing: -0.4 },
  pageSub: { fontSize: 13, color: PRAKTO.sub, marginTop: 2 },
  monthCountPill: {
    backgroundColor: PRAKTO.emeraldSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  monthCountText: { fontSize: 12, fontWeight: '800', color: PRAKTO.primary },
  weekCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 22,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  weekNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  navArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthBtn: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  monthTitle: { fontSize: 16, fontWeight: '800', color: PRAKTO.primary },
  expandBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekStrip: {
    flexDirection: 'row',
    gap: 4,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 14,
    gap: 3,
  },
  dayColToday: {
    backgroundColor: PRAKTO.emeraldSoft,
  },
  dayColSelected: {
    backgroundColor: PRAKTO.primary,
  },
  dayShort: { fontSize: 11, fontWeight: '600', color: PRAKTO.sub },
  dayNum: { fontSize: 16, fontWeight: '800', color: PRAKTO.text },
  dotSlot: { height: 6, alignItems: 'center', justifyContent: 'center' },
  dayBar: { width: 14, height: 3.5, borderRadius: 2 },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: PRAKTO.track,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 11, color: PRAKTO.sub, fontWeight: '600' },
  selectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  selectedDateTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  selectedDateSub: { fontSize: 12.5, color: PRAKTO.sub, marginTop: 1 },
  todayChip: {
    backgroundColor: PRAKTO.emeraldSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  todayChipText: { fontSize: 12, fontWeight: '800', color: PRAKTO.primary },
  emptyCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  emptyIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', color: PRAKTO.text, textAlign: 'center' },
  emptySub: { fontSize: 13, color: PRAKTO.sub, textAlign: 'center', lineHeight: 19 },
  quickWrap: { alignItems: 'center', gap: 8, marginTop: 6 },
  quickLabel: { fontSize: 12, fontWeight: '700', color: PRAKTO.sub },
  quickChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  quickChip: {
    backgroundColor: PRAKTO.track,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  quickChipText: { fontSize: 12, fontWeight: '700', color: PRAKTO.primary },
  sessionList: { gap: 10 },
  sessionCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 20,
    padding: 16,
    gap: 7,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  sessionTime: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.sub,
    fontFamily: PRAKTO.mono,
  },
  badgesRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  sessionTitle: { fontSize: 16.5, fontWeight: '800', color: PRAKTO.text },
  sessionMeta: { fontSize: 12.5, color: PRAKTO.sub },
  sessionActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  sessionPresensiBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: PRAKTO.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sessionPresensiText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  sessionIzinBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: PRAKTO.card,
    borderWidth: 1.5,
    borderColor: PRAKTO.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionIzinText: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.primary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 31, 26, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: PRAKTO.card,
    borderRadius: 24,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    shadowColor: '#0F3D2B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: PRAKTO.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: PRAKTO.text },
  modalClose: { fontSize: 18, fontWeight: '700', color: PRAKTO.sub, paddingHorizontal: 4 },
  modalMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  modalArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: PRAKTO.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalMonthLabel: { fontSize: 16, fontWeight: '800', color: PRAKTO.primary },
  gridHeader: { flexDirection: 'row' },
  gridWeekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCellSlot: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 3,
  },
  gridCellBtn: {
    width: 40,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  gridCellToday: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1.5,
    borderColor: PRAKTO.primary,
  },
  gridCellSelected: {
    backgroundColor: PRAKTO.primary,
  },
  gridCellNum: { fontSize: 14.5, fontWeight: '700', color: PRAKTO.text },
  gridDotSlot: { height: 5, alignItems: 'center', justifyContent: 'center' },
  gridDot: { width: 5, height: 5, borderRadius: 3 },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 4,
  },
  modalTodayBtn: {
    backgroundColor: PRAKTO.emeraldSoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalTodayText: { fontSize: 13.5, fontWeight: '800', color: PRAKTO.primary },
  modalCloseBtn: {
    backgroundColor: PRAKTO.track,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalCloseBtnText: { fontSize: 13.5, fontWeight: '700', color: PRAKTO.sub },
});
