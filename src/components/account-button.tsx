import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppColors } from '@/lib/theme';
import { useAuth } from '@/providers/auth-provider';

/**
 * Round avatar for the screen header. Opens the account screen when sync is configured;
 * otherwise it's a plain decorative leaf badge.
 */
export function AccountButton({ size = 46 }: { size?: number }) {
  const c = useAppColors();
  const { session, configured } = useAuth();
  const email = session?.user.email;

  const avatar = (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: email ? c.accent : c.accentSoft,
          borderColor: c.card,
        },
      ]}>
      {email ? (
        <Text style={[styles.letter, { color: c.onAccent, fontSize: size * 0.4 }]}>
          {email.charAt(0).toUpperCase()}
        </Text>
      ) : (
        <Ionicons name={configured ? 'person' : 'leaf'} size={size * 0.44} color={c.accent} />
      )}
    </View>
  );

  if (!configured) return avatar;

  return (
    <Link href="/account" asChild>
      <Pressable hitSlop={8} accessibilityLabel={email ? 'Account and sync' : 'Sign in to back up'}>
        {avatar}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  letter: { fontWeight: '800' },
});
