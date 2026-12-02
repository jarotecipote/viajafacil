import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../src/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.white,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="nuevo-viaje" options={{ title: 'Nuevo viaje' }} />
        <Stack.Screen name="viaje/[id]" options={{ title: 'Viaje' }} />
        <Stack.Screen name="lugar" options={{ title: 'Lugar' }} />
        <Stack.Screen name="diario" options={{ title: 'Diario de viaje' }} />
      </Stack>
    </>
  );
}
