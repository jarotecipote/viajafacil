import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function tab(name: string, title: string, icon: IconName) {
  return (
    <Tabs.Screen
      name={name}
      options={{
        title,
        tabBarIcon: ({ color, size }) => <Ionicons name={icon} size={size} color={color} />,
      }}
    />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.turquoise,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 6, backgroundColor: colors.white },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      {tab('index', 'Inicio', 'home')}
      {tab('descubrir', 'Descubrir', 'compass')}
      {tab('mapa', 'Mapa', 'map')}
      {tab('itinerario', 'Itinerario', 'calendar')}
      {tab('favoritos', 'Favoritos', 'heart')}
    </Tabs>
  );
}
