import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAKTO } from './AuthShell';
import { Ikon, type NamaIkon } from './Ikon';

export type FloatingTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export interface PraktoTabItem {
  label: string;
  ikon: NamaIkon;
}

interface PraktoTabBarProps extends FloatingTabBarProps {
  tabs: Record<string, PraktoTabItem>;
  hideOnRoutes?: string[];
}

/** Floating pill tab bar seragam bergaya Prakto untuk Praktikan, Asprak, dan Aslab. */
export function PraktoTabBar({ state, navigation, tabs, hideOnRoutes }: PraktoTabBarProps) {
  const insets = useSafeAreaInsets();
  const activeName = state.routes[state.index]?.name;
  if (activeName && hideOnRoutes?.includes(activeName)) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.barOuter,
        { bottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const cfg = tabs[route.name];
          if (!cfg) return null;

          const focused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              style={({ pressed }) => [
                styles.tabItem,
                focused && styles.tabItemActive,
                pressed && !focused && { opacity: 0.7 },
              ]}
            >
              <Ikon
                nama={cfg.ikon}
                size={18}
                color={focused ? '#FFFFFF' : PRAKTO.sub}
              />
              <Text
                style={[styles.tabLabel, focused && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {cfg.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barOuter: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRAKTO.card,
    borderRadius: 999,
    padding: 5,
    borderWidth: 1,
    borderColor: PRAKTO.border,
    shadowColor: PRAKTO.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    gap: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 999,
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: PRAKTO.primary,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: PRAKTO.sub,
  },
  tabLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
