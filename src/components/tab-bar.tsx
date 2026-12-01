import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, LinearTransition } from 'react-native-reanimated';

import { useAppColors } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<string, { on: IconName; off: IconName }> = {
  index: { on: 'today', off: 'today-outline' },
  stats: { on: 'bar-chart', off: 'bar-chart-outline' },
};

/** Height the bar occupies above the bottom inset; screens pad their content by this much. */
export const TAB_BAR_SPACE = 104;

/** Floating ink capsule: the active tab is an olive pill with a label, the rest are round icons. */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useAppColors();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 8 }]} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: c.ink }]}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const icon = ICONS[route.name] ?? { on: 'ellipse', off: 'ellipse-outline' };

          function onPress() {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              Haptics.selectionAsync();
              navigateToTab(route.key);
            }
          }

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}>
              <Animated.View
                layout={LinearTransition.duration(220).easing(Easing.out(Easing.cubic))}
                style={[
                  styles.item,
                  focused
                    ? [styles.itemActive, { backgroundColor: c.accentStrong }]
                    : { backgroundColor: 'rgba(247,244,238,0.1)' },
                ]}>
                <Ionicons name={focused ? icon.on : icon.off} size={20} color="#F7F4EE" />
                {focused && <Text style={styles.label}>{label}</Text>}
              </Animated.View>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            router.push('/explore');
          }}
          accessibilityRole="button"
          accessibilityLabel="Add habits">
          {({ pressed }) => (
            <View style={[styles.item, styles.add, { opacity: pressed ? 0.8 : 1 }]}>
              <Ionicons name="add" size={24} color="#F7F4EE" />
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    gap: 8,
    padding: 8,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  item: {
    height: 52,
    minWidth: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  itemActive: { paddingHorizontal: 22 },
  add: { backgroundColor: 'rgba(247,244,238,0.1)' },
  label: { color: '#F7F4EE', fontSize: 15, fontWeight: '700' },
});
