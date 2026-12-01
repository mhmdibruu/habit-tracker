import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenBackground } from '@/components/screen-background';
import { supabase } from '@/lib/supabase';
import { RADIUS, softShadow, useAppColors, type AppColors } from '@/lib/theme';
import { useAuth } from '@/providers/auth-provider';
import { useHabits, type SyncStatus } from '@/providers/habits-provider';

export default function AccountScreen() {
  const c = useAppColors();
  const { session, initializing, configured } = useAuth();

  let body;
  if (!configured) {
    body = (
      <Text style={[styles.body, { color: c.textMuted }]}>
        Sync isn’t set up. Add your Supabase URL and publishable key to .env.local and restart
        the dev server.
      </Text>
    );
  } else if (initializing) {
    body = <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />;
  } else if (session) {
    body = <SignedIn email={session.user.email ?? 'Signed in'} colors={c} />;
  } else {
    body = <SignInForm colors={c} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function SignedIn({ email, colors: c }: { email: string; colors: AppColors }) {
  const { syncStatus, lastSyncedAt, syncNow } = useHabits();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await supabase?.auth.signOut();
    setSigningOut(false);
  }

  return (
    <View style={styles.section}>
      <View style={[styles.profile, { backgroundColor: c.card }, softShadow(c)]}>
        <View style={[styles.avatar, { backgroundColor: c.accentStrong }]}>
          <Text style={styles.avatarText}>{email.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.welcome, { color: c.textMuted }]}>Welcome back</Text>
          <Text style={[styles.email, { color: c.text }]} numberOfLines={1}>
            {email}
          </Text>
        </View>
      </View>

      <Text style={[styles.groupTitle, { color: c.text }]}>Backup</Text>
      <Pressable
        onPress={syncNow}
        disabled={syncStatus === 'syncing'}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: c.card, opacity: pressed || syncStatus === 'syncing' ? 0.6 : 1 },
          softShadow(c),
        ]}>
        <View style={[styles.rowIcon, { backgroundColor: c.accentSoft }]}>
          <Ionicons name="cloud-upload-outline" size={20} color={c.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.rowTitle, { color: c.text }]}>Sync now</Text>
          <Text style={[styles.syncText, { color: syncColor(syncStatus, c) }]}>
            {syncLabel(syncStatus, lastSyncedAt)}
          </Text>
        </View>
        {syncStatus === 'syncing' ? (
          <ActivityIndicator color={c.accent} />
        ) : (
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        )}
      </Pressable>

      <Pressable
        onPress={signOut}
        disabled={signingOut}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: c.card, opacity: pressed || signingOut ? 0.6 : 1 },
          softShadow(c),
        ]}>
        <View style={[styles.rowIcon, { backgroundColor: c.danger + '1F' }]}>
          <Ionicons name="log-out-outline" size={20} color={c.danger} />
        </View>
        <Text style={[styles.rowTitle, { color: c.danger, flex: 1 }]}>Sign out</Text>
      </Pressable>
      <Text style={[styles.footnote, { color: c.textMuted }]}>
        Your habits stay on this phone after you sign out.
      </Text>
    </View>
  );
}

/** Pill text field for passwords with a show/hide eye button. */
function PasswordInput({
  colors: c,
  style,
  ...props
}: ComponentProps<typeof TextInput> & { colors: AppColors }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.passwordWrap}>
      <TextInput
        {...props}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={c.textMuted}
        style={[style, styles.passwordInput]}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        style={({ pressed }) => [styles.eye, { opacity: pressed ? 0.5 : 1 }]}>
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={c.textMuted} />
      </Pressable>
    </View>
  );
}

function SignInForm({ colors: c }: { colors: AppColors }) {
  const { habits } = useHabits();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Matches the project's auth policy: new passwords need 8+ characters with letters and digits.
  // Sign-in only checks a minimum so accounts made under the old 6-character rule still work.
  const strongEnough = password.length >= 8 && /[a-z]/i.test(password) && /\d/.test(password);
  const canSubmit =
    email.trim().length > 3 && (mode === 'signUp' ? strongEnough : password.length >= 6) && !busy;

  async function submit() {
    if (!supabase || !canSubmit) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const credentials = { email: email.trim(), password };
    if (mode === 'signIn') {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      setBusy(false);
      if (error) setError(error.message);
      // New account (nothing on this phone yet): walk them through setup.
      else if (habits.length === 0) router.replace('/onboarding');
    } else {
      const { data, error } = await supabase.auth.signUp(credentials);
      setBusy(false);
      if (error) setError(error.message);
      else if (!data.session) {
        setNotice('Check your inbox to confirm your email, then sign in here.');
        setMode('signIn');
      } else {
        router.replace('/onboarding');
      }
    }
  }

  const inputStyle = [styles.input, { color: c.text, backgroundColor: c.card, borderColor: c.border }];

  return (
    <View style={styles.section}>
      <View style={[styles.heroIcon, { backgroundColor: c.accentSoft }]}>
        <Ionicons name="cloud-outline" size={36} color={c.accent} />
      </View>
      <Text style={[styles.title, { color: c.text }]}>Back up your streaks</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Sign in to save your habits to the cloud and use them on any phone. The app works
        without an account too.
      </Text>

      <View style={[styles.segment, { backgroundColor: c.card, borderColor: c.border }]}>
        {(['signIn', 'signUp'] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setError(null);
            }}
            style={[styles.segmentItem, mode === m && { backgroundColor: c.ink }]}>
            <Text style={[styles.segmentText, { color: mode === m ? '#F7F4EE' : c.textMuted }]}>
              {m === 'signIn' ? 'Sign in' : 'Create account'}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={c.textMuted}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        style={inputStyle}
      />
      <PasswordInput
        colors={c}
        value={password}
        onChangeText={setPassword}
        placeholder={mode === 'signUp' ? 'Password (8+ letters & numbers)' : 'Password'}
        autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
        textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
        onSubmitEditing={submit}
        returnKeyType="go"
        style={inputStyle}
      />

      {error && <Text style={[styles.message, { color: c.danger }]}>{error}</Text>}
      {notice && <Text style={[styles.message, { color: c.text }]}>{notice}</Text>}

      <Pressable
        onPress={submit}
        disabled={!canSubmit}
        style={({ pressed }) => [
          styles.primaryButton,
          { backgroundColor: c.ink, opacity: !canSubmit ? 0.4 : pressed ? 0.75 : 1 },
        ]}>
        {busy ? (
          <ActivityIndicator color="#F7F4EE" />
        ) : (
          <Text style={styles.primaryButtonText}>{mode === 'signIn' ? 'Sign in' : 'Create account'}</Text>
        )}
      </Pressable>
    </View>
  );
}

function syncLabel(status: SyncStatus, last: Date | null) {
  switch (status) {
    case 'syncing':
      return 'Syncing…';
    case 'error':
      return 'Couldn’t sync. Check your connection and try again.';
    case 'synced':
      return last
        ? `Backed up at ${last.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
        : 'Backed up';
    default:
      return 'Not synced yet';
  }
}

function syncColor(status: SyncStatus, c: AppColors) {
  if (status === 'error') return c.danger;
  if (status === 'synced') return c.accent;
  return c.textMuted;
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 24, paddingBottom: 48, flexGrow: 1 },
  section: { gap: 12, alignItems: 'stretch' },
  heroIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.8, textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center', lineHeight: 21, marginBottom: 8 },
  segment: { flexDirection: 'row', borderRadius: 999, padding: 4, borderWidth: StyleSheet.hairlineWidth },
  segmentItem: { flex: 1, height: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '700' },
  input: { height: 56, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, fontSize: 16 },
  message: { fontSize: 14, textAlign: 'center' },
  passwordWrap: { justifyContent: 'center' },
  passwordInput: { paddingRight: 56 },
  eye: { position: 'absolute', right: 6, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { height: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryButtonText: { color: '#F7F4EE', fontSize: 17, fontWeight: '800' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: RADIUS.tile },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#F7F4EE', fontSize: 24, fontWeight: '900' },
  welcome: { fontSize: 13, fontWeight: '500' },
  email: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  groupTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: RADIUS.row },
  rowIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '700' },
  syncText: { fontSize: 13, fontWeight: '500' },
  footnote: { fontSize: 12, textAlign: 'center', marginTop: 4 },
});
