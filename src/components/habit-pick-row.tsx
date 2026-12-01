import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { splitName } from '@/lib/habits';
import { RADIUS, softShadow, type AppColors } from '@/lib/theme';

/** Selectable habit row (icon tile, name, round add/check toggle). Used by Explore and onboarding. */
export function HabitPickRow({
  name,
  added = false,
  on,
  onPress,
  onIconPress,
  colors: c,
}: {
  name: string;
  /** Already in the user's list: shown faded and not selectable. */
  added?: boolean;
  on: boolean;
  onPress: () => void;
  /** When set, the icon tile is its own button (used to change a custom habit's icon). */
  onIconPress?: () => void;
  colors: AppColors;
}) {
  const { icon, label } = splitName(name);
  return (
    <Pressable
      onPress={onPress}
      disabled={added}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on || added, disabled: added }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: c.card,
          borderColor: on ? c.accent : 'transparent',
          opacity: added ? 0.55 : pressed ? 0.8 : 1,
        },
        softShadow(c),
      ]}>
      {onIconPress ? (
        <Pressable
          onPress={onIconPress}
          hitSlop={6}
          accessibilityLabel="Change icon"
          style={[styles.icon, styles.iconEdit, { backgroundColor: c.bgTop, borderColor: c.accent }]}>
          <Text style={styles.emoji}>{icon ?? '✨'}</Text>
          <View style={[styles.editBadge, { backgroundColor: c.accentStrong }]}>
            <Ionicons name="pencil" size={9} color="#F7F4EE" />
          </View>
        </Pressable>
      ) : (
        <View style={[styles.icon, { backgroundColor: c.bgTop }]}>
          <Text style={styles.emoji}>{icon ?? '✨'}</Text>
        </View>
      )}
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {label}
      </Text>
      {added ? (
        <Text style={[styles.meta, { color: c.textMuted }]}>Added</Text>
      ) : (
        <View
          style={[
            styles.toggle,
            on
              ? { backgroundColor: c.accentStrong, borderColor: c.accentStrong }
              : { backgroundColor: c.empty, borderColor: c.border },
          ]}>
          <Ionicons name={on ? 'checkmark' : 'add'} size={18} color={on ? '#F7F4EE' : c.text} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingRight: 14,
    borderRadius: RADIUS.row,
    borderWidth: 1.5,
  },
  icon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 22 },
  iconEdit: { borderWidth: 1.5, borderStyle: 'dashed' },
  editBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1, fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 13, fontWeight: '500' },
  toggle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
