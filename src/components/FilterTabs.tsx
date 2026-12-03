import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PRAKTO } from './AuthShell';

export interface FilterTabOption<T extends string> {
  value: T;
  label: string;
  badge?: number | string;
}

export interface FilterTabsProps<T extends string> {
  options: readonly FilterTabOption<T>[];
  value: T;
  onChange: (nextValue: T) => void;
  variant?: 'segmented' | 'pills';
  accessibilityLabel?: string;
}

/**
 * Komponen pemilih filter bertipe generik yang reusable (`segmented` untuk tab sejajar penuh,
 * `pills` untuk deretan chip horizontal yang dapat di-scroll).
 */
export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'segmented',
  accessibilityLabel,
}: FilterTabsProps<T>) {
  if (variant === 'pills') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
        contentContainerStyle={styles.pillsContainer}
      >
        {options.map((opt) => {
          const aktif = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onChange(opt.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: aktif }}
              style={({ pressed }) => [
                styles.pillItem,
                aktif && styles.pillItemActive,
                pressed && !aktif && styles.pressed,
              ]}
            >
              <Text
                style={[styles.pillLabel, aktif && styles.pillLabelActive]}
                numberOfLines={1}
              >
                {opt.label}
              </Text>
              {opt.badge !== undefined && (
                <View
                  style={[styles.pillBadge, aktif && styles.pillBadgeActive]}
                >
                  <Text
                    style={[
                      styles.pillBadgeText,
                      aktif && styles.pillBadgeTextActive,
                    ]}
                  >
                    {opt.badge}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={styles.segmentTrack}
    >
      {options.map((opt) => {
        const aktif = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: aktif }}
            style={({ pressed }) => [
              styles.segmentItem,
              aktif && styles.segmentItemActive,
              pressed && !aktif && styles.pressed,
            ]}
          >
            <Text
              style={[styles.segmentLabel, aktif && styles.segmentLabelActive]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
            {opt.badge !== undefined && (
              <View
                style={[
                  styles.segmentBadge,
                  aktif && styles.segmentBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.segmentBadgeText,
                    aktif && styles.segmentBadgeTextActive,
                  ]}
                >
                  {opt.badge}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: PRAKTO.track,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  segmentItemActive: {
    backgroundColor: PRAKTO.primary,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  segmentLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  segmentBadge: {
    backgroundColor: PRAKTO.card,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  segmentBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  segmentBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: PRAKTO.sub,
  },
  segmentBadgeTextActive: {
    color: '#FFFFFF',
  },
  pillsContainer: {
    gap: 8,
    paddingVertical: 2,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRAKTO.card,
    borderWidth: 1,
    borderColor: PRAKTO.border,
  },
  pillItemActive: {
    backgroundColor: PRAKTO.primary,
    borderColor: PRAKTO.primary,
  },
  pillLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  pillLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  pillBadge: {
    backgroundColor: PRAKTO.track,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  pillBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  pillBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: PRAKTO.sub,
  },
  pillBadgeTextActive: {
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.78,
  },
});
