import '@/lib/silence-expo-go-warnings';

import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { COLORS as c } from '@/lib/theme';
import { AuthProvider } from '@/providers/auth-provider';
import { HabitsProvider } from '@/providers/habits-provider';

export default function RootLayout() {
  const base = DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: c.accent,
      background: c.bgTop,
      card: c.bgTop,
      text: c.text,
      border: c.border,
    },
  };

  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <HabitsProvider>
          <Stack
            screenOptions={{
              headerShadowVisible: false,
              headerTintColor: c.accent,
              headerTitleStyle: { color: c.text, fontWeight: '800' },
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="onboarding"
              options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }}
            />
            <Stack.Screen
              name="celebrate"
              options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }}
            />
            <Stack.Screen name="explore" options={{ headerShown: false }} />
            <Stack.Screen name="settings" options={{ headerShown: false }} />
            <Stack.Screen name="habit/[id]" options={{ title: 'Edit habit', presentation: 'modal' }} />
            <Stack.Screen name="account" options={{ title: 'Account', presentation: 'modal' }} />
          </Stack>
        </HabitsProvider>
      </AuthProvider>
      <StatusBar style="dark" />
    </ThemeProvider>
  );
}
