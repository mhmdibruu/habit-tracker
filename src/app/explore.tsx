import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmojiPicker } from '@/components/emoji-picker';
import { HabitPickRow } from '@/components/habit-pick-row';
import { IconButton } from '@/components/icon-button';
import { ScreenBackground } from '@/components/screen-background';
import { HABIT_CATALOG } from '@/lib/habit-catalog';
import { splitName, startsWithEmoji, withIcon } from '@/lib/habits';
import { RADIUS, softShadow, useAppColors } from '@/lib/theme';
import { useHabits } from '@/providers/habits-provider';

const ALL_SUGGESTIONS = [...new Set(HABIT_CATALOG.flatMap((cat) => cat.habits))];

export default function ExploreScreen() {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInputInstance>(null);
  const { habits, addHabits } = useHabits();
  const [category, setCategory] = useState(HABIT_CATALOG[0].key);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  /** Custom habit waiting for an icon; `replace` is set when changing an existing one. */
  const [iconFor, setIconFor] = useState<{ base: string; replace?: string } | null>(null);

  const existing = new Set(habits.map((h) => h.name.toLowerCase()));
  const q = query.trim().toLowerCase();
  const active = HABIT_CATALOG.find((cat) => cat.key === category) ?? HABIT_CATALOG[0];
  const list = q
    ? ALL_SUGGESTIONS.filter((n) => splitName(n).label.toLowerCase().includes(q))
    : active.habits;
  const exactMatch = [...ALL_SUGGESTIONS, ...custom].some(
    (n) => n.toLowerCase() === q || splitName(n).label.toLowerCase() === q,
  );

  function toggle(name: string) {
    Haptics.selectionAsync();
    setSelected((s) => (s.includes(name) ? s.filter((n) => n !== name) : [...s, name]));
  }

  function addCustom(name: string) {
    if (!custom.some((n) => n.toLowerCase() === name.toLowerCase())) setCustom((cs) => [name, ...cs]);
    setSelected((s) => (s.includes(name) ? s : [...s, name]));
  }

  function createCustom() {
    const name = query.trim();
    if (!name) return;
    Haptics.selectionAsync();
    setQuery('');
    // Already typed with an emoji in front? Use it as-is; otherwise pick an icon first.
    if (splitName(name).icon) addCustom(name);
    else setIconFor({ base: name });
  }

  function applyIcon(emoji: string | null) {
    if (!iconFor) return;
    const final = withIcon(iconFor.base, emoji);
    const old = iconFor.replace;
    if (old) {
      setCustom((cs) => cs.map((n) => (n === old ? final : n)));
      setSelected((s) => s.map((n) => (n === old ? final : n)));
    } else {
      addCustom(final);
    }
    setIconFor(null);
  }

  function addSelected() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addHabits(selected);
    router.back();
  }

  const row = (name: string) => (
    <HabitPickRow
      key={name}
      name={name}
      added={existing.has(name.toLowerCase())}
      on={selected.includes(name)}
      onPress={() => toggle(name)}
      colors={c}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Top bar: back + search */}
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          <IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="Back" />
          <View style={[styles.search, { backgroundColor: c.card, borderColor: c.border }]}>
            <Ionicons name="search" size={18} color={c.textMuted} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => (q && !exactMatch ? createCustom() : undefined)}
              placeholder="Search or name your own…"
              placeholderTextColor={c.textMuted}
              returnKeyType={q && !exactMatch ? 'done' : 'search'}
              maxLength={60}
              style={[styles.searchInput, { color: c.text }]}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={c.textMuted} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}>
          <View>
            <Text style={[styles.title, { color: c.text }]}>Explore</Text>
            <Text style={[styles.subtitle, { color: c.textMuted }]}>
              Pick habits to add, or create your own.
            </Text>
          </View>

          {!q && (
            <View style={styles.grid}>
              {HABIT_CATALOG.map((cat) => {
                const on = cat.key === category;
                const picked = cat.habits.filter((n) => selected.includes(n)).length;
                return (
                  <Pressable
                    key={cat.key}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setCategory(cat.key);
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => [
                      styles.catCard,
                      { backgroundColor: on ? c.accentStrong : c.card, opacity: pressed ? 0.8 : 1 },
                      softShadow(c),
                    ]}>
                    <View
                      style={[
                        styles.catIcon,
                        { backgroundColor: on ? 'rgba(247,244,238,0.18)' : c.accentSoft },
                      ]}>
                      <Ionicons name={cat.icon} size={22} color={on ? '#F7F4EE' : c.accent} />
                    </View>
                    <Text style={[styles.catTitle, { color: on ? '#F7F4EE' : c.text }]}>{cat.title}</Text>
                    <Text style={[styles.catMeta, { color: on ? 'rgba(247,244,238,0.75)' : c.textMuted }]}>
                      {picked > 0 ? `${picked} selected` : `${cat.habits.length} habits`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {custom.length > 0 && !q && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: c.text }]}>Your own</Text>
              {custom.map((name) => (
                <HabitPickRow
                  key={name}
                  name={name}
                  added={existing.has(name.toLowerCase())}
                  on={selected.includes(name)}
                  onPress={() => toggle(name)}
                  onIconPress={() => setIconFor({ base: name, replace: name })}
                  colors={c}
                />
              ))}
              <Text style={[styles.rowMeta, { color: c.textMuted }]}>Tap an icon to change it.</Text>
            </View>
          )}

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>
              {q ? `Results for “${query.trim()}”` : active.title}
            </Text>

            {q && !exactMatch && (
              <Animated.View entering={FadeIn.duration(200)}>
                <Pressable
                  onPress={createCustom}
                  style={({ pressed }) => [
                    styles.createRow,
                    { borderColor: c.accent, backgroundColor: c.accentSoft, opacity: pressed ? 0.7 : 1 },
                  ]}>
                  <View style={[styles.rowIcon, { backgroundColor: c.card }]}>
                    <Ionicons name="add" size={22} color={c.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowName, { color: c.text }]} numberOfLines={1}>
                      Create “{query.trim()}”
                    </Text>
                    <Text style={[styles.rowMeta, { color: c.textMuted }]}>
                      {startsWithEmoji(query.trim()) ? 'Add with this icon' : 'Next, choose an icon'}
                    </Text>
                  </View>
                </Pressable>
              </Animated.View>
            )}

            {list.map(row)}
            {q && list.length === 0 && exactMatch && (
              <Text style={[styles.rowMeta, { color: c.textMuted }]}>Already in your list above.</Text>
            )}
          </View>
        </ScrollView>

        {/* Bottom action */}
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]} pointerEvents="box-none">
          {selected.length > 0 ? (
            <Animated.View entering={FadeInDown.duration(200)}>
              <Pressable
                onPress={addSelected}
                style={({ pressed }) => [
                  styles.primary,
                  { backgroundColor: c.ink, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Ionicons name="checkmark-circle" size={20} color="#F7F4EE" />
                <Text style={styles.primaryText}>
                  Add {selected.length} habit{selected.length === 1 ? '' : 's'}
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <Pressable
              onPress={() => inputRef.current?.focus()}
              style={({ pressed }) => [
                styles.primary,
                { backgroundColor: c.accentStrong, opacity: pressed ? 0.85 : 1 },
              ]}>
              <Ionicons name="create-outline" size={20} color="#F7F4EE" />
              <Text style={styles.primaryText}>Create your own</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>

      <EmojiPicker
        visible={iconFor !== null}
        subject={iconFor ? splitName(iconFor.base).label : ''}
        current={iconFor ? splitName(iconFor.base).icon : null}
        noneLabel={iconFor?.replace ? 'Remove icon' : 'Skip, no icon'}
        onPick={applyIcon}
        onClose={() => {
          // Cancelling a new habit puts its name back in the search box.
          if (iconFor && !iconFor.replace) setQuery(iconFor.base);
          setIconFor(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 8 },
  search: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 22 },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  subtitle: { fontSize: 15, fontWeight: '500', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  catCard: { width: '47.5%', flexGrow: 1, borderRadius: RADIUS.tile, padding: 16, gap: 4, minHeight: 124 },
  catIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 'auto',
  },
  catTitle: { fontSize: 16, fontWeight: '800', marginTop: 12 },
  catMeta: { fontSize: 12, fontWeight: '500' },
  section: { gap: 10 },
  sectionTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginBottom: 2 },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.row,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  rowIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: 16, fontWeight: '700' },
  rowMeta: { fontSize: 13, fontWeight: '500' },
  bottom: { position: 'absolute', left: 20, right: 20, bottom: 0 },
  primary: {
    height: 58,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  primaryText: { color: '#F7F4EE', fontSize: 17, fontWeight: '800' },
});
