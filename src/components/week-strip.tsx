import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateKey, habitStartKey, type Habit } from '@/lib/habits';
import { useAppColors } from '@/lib/theme';

type Props = {
  habits: Habit[];
  selected: string;
  onSelect: (key: string) => void;
};

/** This week (Mon–Sun) as capsules. The selected day is a tall olive capsule; perfect days get a check. */
export function WeekStrip({ habits, selected, onSelect }: Props) {
  const c = useAppColors();
  const now = new Date();
  const todayKey = dateKey(now);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const starts = habits.map(habitStartKey);

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = dateKey(date);
    const active = habits.filter((_, j) => starts[j] <= key);
    const done = active.filter((h) => h.completed[key]).length;
    return { date, key, done, possible: active.length, future: key > todayKey };
  });

  return (
    <View style={styles.row}>
      {days.map((d) => {
        const isSel = d.key === selected;
        const isToday = d.key === todayKey;
        const perfect = d.possible > 0 && d.done === d.possible;
        const short = d.date.toLocaleDateString(undefined, { weekday: 'short' });
        return (
          <Pressable
            key={d.key}
            disabled={d.future}
            onPress={() => {
              Haptics.selectionAsync();
              onSelect(d.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSel, disabled: d.future }}
            accessibilityLabel={`${d.date.toLocaleDateString(undefined, { weekday: 'long' })}: ${
              d.future ? 'upcoming' : `${d.done} of ${d.possible} done`
            }`}
            style={styles.col}>
            {isSel ? (
              <Ionicons name="caret-down" size={14} color={c.text} style={styles.marker} />
            ) : (
              <Text
                style={[
                  styles.label,
                  { color: isToday ? c.text : c.textMuted, fontWeight: isToday ? '800' : '500' },
                ]}>
                {short}
              </Text>
            )}

            <View
              style={[
                styles.capsule,
                isSel
                  ? [styles.capsuleSel, { backgroundColor: c.accentStrong, borderColor: c.ink }]
                  : {
                      backgroundColor: d.future ? 'rgba(255,255,255,0.35)' : c.card,
                      borderColor: isToday ? c.accent : c.textMuted + '59',
                      opacity: d.future ? 0.6 : 1,
                    },
              ]}>
              {isSel ? (
                <>
                  <Text style={styles.selLabel}>{short}</Text>
                  <Text style={styles.selNum}>{d.date.getDate()}</Text>
                  {perfect && <Ionicons name="checkmark-circle" size={16} color="#F7F4EE" />}
                </>
              ) : perfect ? (
                <View style={[styles.badge, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
                  <Ionicons name="checkmark" size={14} color={c.accent} />
                </View>
              ) : (
                <>
                  <Text style={[styles.num, { color: d.future ? c.textMuted : c.text }]}>
                    {d.date.getDate()}
                  </Text>
                  {!d.future && d.done > 0 && (
                    <View style={[styles.dot, { backgroundColor: c.accent }]} />
                  )}
                </>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  col: { flex: 1, alignItems: 'center', gap: 8 },
  label: { fontSize: 12, height: 16 },
  marker: { height: 16 },
  capsule: {
    width: '100%',
    maxWidth: 46,
    height: 64,
    borderRadius: 999,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  capsuleSel: { height: 92, gap: 2 },
  selLabel: { color: '#F7F4EE', fontSize: 11, fontWeight: '600', opacity: 0.85 },
  selNum: { color: '#F7F4EE', fontSize: 18, fontWeight: '900' },
  num: { fontSize: 15, fontWeight: '700' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
