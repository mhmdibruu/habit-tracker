import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useAppColors } from '@/lib/theme';

type Props<K extends string> = {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  /** Stretch pills to fill the row instead of scrolling. */
  fill?: boolean;
};

/** Row of pills; the active one is an ink capsule. */
export function Segment<K extends string>({ options, value, onChange, fill = false }: Props<K>) {
  const c = useAppColors();
  const pills = options.map((o) => {
    const on = o.key === value;
    return (
      <Pressable
        key={o.key}
        onPress={() => {
          if (on) return;
          Haptics.selectionAsync();
          onChange(o.key);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={({ pressed }) => [
          styles.pill,
          fill && styles.pillFill,
          {
            backgroundColor: on ? c.ink : c.card,
            borderColor: on ? c.ink : c.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}>
        <Text numberOfLines={1} style={[styles.text, { color: on ? '#F7F4EE' : c.text }]}>
          {o.label}
        </Text>
      </Pressable>
    );
  });

  if (fill) return <>{pills}</>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {pills}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  pill: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 220,
  },
  pillFill: { flex: 1, paddingHorizontal: 8 },
  text: { fontSize: 15, fontWeight: '600' },
});
