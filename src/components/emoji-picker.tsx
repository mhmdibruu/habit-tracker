import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { startsWithEmoji } from '@/lib/habits';
import { RADIUS, useAppColors } from '@/lib/theme';

const GROUPS: { title: string; emojis: string[] }[] = [
  { title: 'Popular', emojis: ['💧', '📖', '🚶', '🧘', '🏋️', '😴', '🥗', '✍️', '🙏', '🧹', '🗣️', '🎸'] },
  { title: 'Health', emojis: ['🍎', '🥦', '💊', '🦷', '🧴', '🚭', '☕', '🍵', '🥤', '🍳', '🛌', '🌙'] },
  { title: 'Activity', emojis: ['🏃', '🚴', '🏊', '🤸', '⚽', '🏀', '🎾', '🧗', '🥾', '💪', '👟', '⛹️'] },
  { title: 'Mind', emojis: ['🧠', '🌿', '🌸', '🌞', '📝', '🎨', '🎧', '🎹', '📚', '💡', '🕯️', '🌈'] },
  { title: 'Life', emojis: ['🏠', '🛒', '💰', '📅', '⏰', '💻', '📞', '💬', '❤️', '🐕', '🌱', '🧺'] },
  { title: 'Fun', emojis: ['⭐', '🔥', '🎯', '🏆', '🚀', '🎮', '📷', '✈️', '🎉', '🍀', '🌊', '⛰️'] },
];

type Props = {
  visible: boolean;
  /** Shown in the sheet title, e.g. the habit's name. */
  subject: string;
  current: string | null;
  onPick: (emoji: string | null) => void;
  onClose: () => void;
  /** Label for the "no icon" action. Defaults to "No icon". */
  noneLabel?: string;
};

/** Bottom sheet for choosing a habit's emoji icon: a curated grid, or type any emoji. */
export function EmojiPicker({ visible, subject, current, onPick, onClose, noneLabel = 'No icon' }: Props) {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const [typed, setTyped] = useState('');
  const typedEmoji = typed.trim().split(/\s+/)[0] ?? '';
  const typedOk = typedEmoji.length > 0 && startsWithEmoji(typedEmoji);

  function choose(emoji: string | null) {
    Haptics.selectionAsync();
    setTyped('');
    onPick(emoji);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close icon picker" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
        <View style={[styles.sheet, { backgroundColor: c.bgTop, paddingBottom: insets.bottom + 16 }]}>
          <View style={[styles.handle, { backgroundColor: c.border }]} />
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: c.text }]}>Choose an icon</Text>
              <Text style={[styles.subtitle, { color: c.textMuted }]} numberOfLines={1}>
                for “{subject}”
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={[styles.close, { backgroundColor: c.card, borderColor: c.border }]}>
              <Ionicons name="close" size={18} color={c.text} />
            </Pressable>
          </View>

          {/* Type any emoji */}
          <View style={[styles.typeRow, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.typePreview}>{typedOk ? typedEmoji : current ?? '🙂'}</Text>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={() => typedOk && choose(typedEmoji)}
              placeholder="Or type any emoji from your keyboard"
              placeholderTextColor={c.textMuted}
              returnKeyType="done"
              maxLength={16}
              style={[styles.typeInput, { color: c.text }]}
            />
            <Pressable
              onPress={() => choose(typedEmoji)}
              disabled={!typedOk}
              style={[styles.useBtn, { backgroundColor: c.ink, opacity: typedOk ? 1 : 0.3 }]}>
              <Text style={styles.useText}>Use</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.grid} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {GROUPS.map((g) => (
              <View key={g.title} style={styles.group}>
                <Text style={[styles.groupTitle, { color: c.textMuted }]}>{g.title.toUpperCase()}</Text>
                <View style={styles.emojis}>
                  {g.emojis.map((e) => {
                    const on = e === current;
                    return (
                      <Pressable
                        key={e}
                        onPress={() => choose(e)}
                        accessibilityLabel={`Icon ${e}`}
                        accessibilityState={{ selected: on }}
                        style={({ pressed }) => [
                          styles.cell,
                          {
                            backgroundColor: on ? c.accentSoft : c.card,
                            borderColor: on ? c.accent : 'transparent',
                            opacity: pressed ? 0.6 : 1,
                          },
                        ]}>
                        <Text style={styles.emoji}>{e}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>

          <Pressable onPress={() => choose(null)} style={({ pressed }) => [styles.none, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.noneText, { color: c.textMuted }]}>{noneLabel}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(30,36,20,0.35)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '82%',
    gap: 14,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontWeight: '500', marginTop: 2 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 14,
    paddingRight: 6,
    height: 54,
  },
  typePreview: { fontSize: 24 },
  typeInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  useBtn: { height: 42, paddingHorizontal: 18, borderRadius: 999, justifyContent: 'center' },
  useText: { color: '#F7F4EE', fontSize: 15, fontWeight: '800' },
  grid: { flexGrow: 0 },
  group: { gap: 8, marginBottom: 14 },
  groupTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  emojis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: {
    width: '14.2%',
    flexGrow: 1,
    aspectRatio: 1,
    maxWidth: 56,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 24 },
  none: { alignItems: 'center', paddingVertical: 6 },
  noneText: { fontSize: 15, fontWeight: '700' },
});
