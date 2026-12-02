import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  type SectionListData,
  type SectionListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from '../../components/AuthShell';
import { EmptyState } from '../../components/EmptyState';
import { Ikon } from '../../components/Ikon';
import { ScheduleCard } from '../../components/ScheduleCard';
import { ErrorState, LoadingState } from '../../components/StateView';
import { useSchedules } from '../../features/schedule-monitoring/hooks/useSchedules';
import type {
  MonitoredScheduleItem,
  SchedulePhase,
  ScheduleSection,
} from '../../features/schedule-monitoring/types';

type OpsiFase = 'semua' | SchedulePhase;

const DAFTAR_OPSI_FASE: { key: OpsiFase; label: string }[] = [
  { key: 'semua', label: 'Semua Jadwal' },
  { key: 'berlangsung', label: 'Sedang Berlangsung' },
  { key: 'akan_datang', label: 'Akan Datang' },
];

const keyExtractorJadwal = (item: MonitoredScheduleItem): string => item.sesi.id;

/**
 * Layar Pemantauan Jadwal & Lokasi Praktikum untuk Aslab (FR-08).
 * Menampilkan sesi yang sedang berlangsung dan akan datang lengkap dengan lokasi dan waktu WIB.
 */
export default function AslabJadwalMonitoringScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [faseAktif, setFaseAktif] = useState<OpsiFase>('semua');
  const [labAktifId, setLabAktifId] = useState<string>('semua');
  const [kataKunci, setKataKunci] = useState<string>('');

  const {
    hasil,
    daftarLab,
    loading,
    refreshing,
    error,
    muatUlang,
    segarkan,
  } = useSchedules({
    laboratoriumId: labAktifId,
    kataKunci,
    fase: faseAktif,
  });

  const kembali = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/aslab/dashboard' as never);
    }
  }, [router]);

  const renderItem = useCallback(
    ({ item }: SectionListRenderItemInfo<MonitoredScheduleItem, ScheduleSection>) => (
      <ScheduleCard item={item} />
    ),
    []
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<MonitoredScheduleItem, ScheduleSection> }) => (
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{section.judul}</Text>
          <Text style={styles.sectionSub}>{section.subjudul}</Text>
        </View>
        <View
          style={[
            styles.sectionCountBadge,
            section.key === 'berlangsung' && styles.sectionCountLive,
          ]}
        >
          <Text
            style={[
              styles.sectionCountText,
              section.key === 'berlangsung' && { color: PRAKTO.green },
            ]}
          >
            {section.data.length} Sesi
          </Text>
        </View>
      </View>
    ),
    []
  );

  const sectionsTampil = loading || error ? [] : hasil.sections;
  const sedangDifilter =
    faseAktif !== 'semua' || labAktifId !== 'semua' || kataKunci.trim().length > 0;

  return (
    <SectionList
      sections={sectionsTampil}
      keyExtractor={keyExtractorJadwal}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      stickySectionHeadersEnabled={false}
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 36,
        },
      ]}
      ItemSeparatorComponent={PemisahItem}
      SectionSeparatorComponent={PemisahSeksi}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void segarkan()}
          tintColor={PRAKTO.primary}
          colors={[PRAKTO.primary]}
        />
      }
      ListHeaderComponent={
        <View style={styles.headerBlock}>
          {/* Top Navigation Bar */}
          <View style={styles.topBar}>
            <Pressable
              onPress={kembali}
              accessibilityRole="button"
              accessibilityLabel="Kembali ke dashboard"
              style={styles.backBtn}
            >
              <Ikon nama="kembali" size={19} color={PRAKTO.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle} numberOfLines={1}>
                Jadwal & Lokasi Praktikum
              </Text>
              <Text style={styles.pageSub} numberOfLines={1}>
                Acuan waktu dipantau pada {hasil.labelJamAcuanWib}
              </Text>
            </View>
          </View>

          {/* Ringkasan Berlangsung vs Akan Datang */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryBox, styles.summaryBoxLive]}>
              <Text style={[styles.summaryLabel, { color: PRAKTO.green }]}>
                SEDANG BERLANGSUNG
              </Text>
              <Text style={[styles.summaryNumber, { color: PRAKTO.green }]}>
                {loading ? '—' : hasil.totalBerlangsung}
              </Text>
              <Text style={styles.summaryHint}>Sesi aktif di ruang lab</Text>
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>AKAN DATANG</Text>
              <Text style={styles.summaryNumber}>
                {loading ? '—' : hasil.totalAkanDatang}
              </Text>
              <Text style={styles.summaryHint}>Jadwal terencana berikutnya</Text>
            </View>
          </View>

          {/* Pencarian & Filter */}
          <View style={styles.filterCard}>
            <View style={styles.searchBox}>
              <Ikon nama="cari" size={16} color={PRAKTO.muted} />
              <TextInput
                value={kataKunci}
                onChangeText={setKataKunci}
                placeholder="Cari praktikum, kelas, atau lokasi..."
                placeholderTextColor={PRAKTO.muted}
                style={styles.searchInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {kataKunci.length > 0 && (
                <Pressable
                  onPress={() => setKataKunci('')}
                  accessibilityRole="button"
                  accessibilityLabel="Bersihkan kata kunci"
                  hitSlop={8}
                >
                  <Text style={styles.clearBtnText}>Reset</Text>
                </Pressable>
              )}
            </View>

            {/* Filter Fase Waktu */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {DAFTAR_OPSI_FASE.map((opsi) => {
                const aktif = faseAktif === opsi.key;
                return (
                  <Pressable
                    key={opsi.key}
                    onPress={() => setFaseAktif(opsi.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: aktif }}
                    style={[styles.chip, aktif && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, aktif && styles.chipTextActive]}>
                      {opsi.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Filter Lokasi Laboratorium */}
            {daftarLab.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                <Pressable
                  onPress={() => setLabAktifId('semua')}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: labAktifId === 'semua' }}
                  style={[
                    styles.chipSecondary,
                    labAktifId === 'semua' && styles.chipSecondaryActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipSecondaryText,
                      labAktifId === 'semua' && styles.chipSecondaryTextActive,
                    ]}
                  >
                    Semua Lokasi Lab
                  </Text>
                </Pressable>

                {daftarLab.map((lab) => {
                  const aktif = labAktifId === lab.id;
                  return (
                    <Pressable
                      key={lab.id}
                      onPress={() => setLabAktifId(lab.id)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: aktif }}
                      style={[
                        styles.chipSecondary,
                        aktif && styles.chipSecondaryActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipSecondaryText,
                          aktif && styles.chipSecondaryTextActive,
                        ]}
                      >
                        {lab.nama}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.stateWrap}>
          {error ? (
            <ErrorState pesan={error} onCoba={muatUlang} />
          ) : loading ? (
            <LoadingState teks="Memuat jadwal dan lokasi pelaksanaan praktikum..." />
          ) : (
            <EmptyState
              ikon="jadwal"
              judul={
                sedangDifilter
                  ? 'Tidak ada jadwal yang sesuai filter'
                  : 'Belum ada jadwal berlangsung atau akan datang'
              }
              deskripsi={
                sedangDifilter
                  ? 'Ubah pilihan fase waktu, lokasi laboratorium, atau kata kunci pencarian untuk melihat jadwal lain.'
                  : 'Jadwal praktikum yang dibuka maupun direncanakan oleh Asprak akan tampil otomatis di halaman ini.'
              }
            />
          )}
        </View>
      }
    />
  );
}

function PemisahItem() {
  return <View style={styles.itemSeparator} />;
}

function PemisahSeksi() {
  return <View style={styles.sectionSeparator} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PRAKTO.bg,
  },
  content: {
    paddingHorizontal: 18,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    flexGrow: 1,
  },
  headerBlock: {
    gap: 14,
    marginBottom: 8,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: PRAKTO.text,
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryBox: {
    flex: 1,
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 4,
  },
  summaryBoxLive: {
    backgroundColor: PRAKTO.greenSoft,
    borderColor: PRAKTO.greenBorder,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: PRAKTO.primary,
    letterSpacing: 0.5,
  },
  summaryNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  summaryHint: {
    fontSize: 11.5,
    color: PRAKTO.sub,
  },
  filterCard: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRAKTO.bg,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: PRAKTO.text,
    paddingVertical: 8,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: PRAKTO.primary,
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.track,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  chipActive: {
    backgroundColor: PRAKTO.primary,
    borderColor: PRAKTO.primary,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipSecondary: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: PRAKTO.bg,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  chipSecondaryActive: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderColor: PRAKTO.primary,
  },
  chipSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: PRAKTO.sub,
  },
  chipSecondaryTextActive: {
    color: PRAKTO.primary,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 8,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: PRAKTO.text,
  },
  sectionSub: {
    fontSize: 12,
    color: PRAKTO.sub,
    marginTop: 1,
  },
  sectionCountBadge: {
    backgroundColor: PRAKTO.emeraldSoft,
    borderWidth: 1,
    borderColor: PRAKTO.greenBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sectionCountLive: {
    backgroundColor: PRAKTO.greenSoft,
  },
  sectionCountText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: PRAKTO.primary,
  },
  itemSeparator: {
    height: 10,
  },
  sectionSeparator: {
    height: 8,
  },
  stateWrap: {
    backgroundColor: PRAKTO.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    marginTop: 6,
  },
});
