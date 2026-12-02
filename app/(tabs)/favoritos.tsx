import { useCallback, useState } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { getCategory } from '../../src/categories';
import { FavoritePlace, listFavorites, setFavorite } from '../../src/db';

export default function Favoritos() {
  const router = useRouter();
  const [favs, setFavs] = useState<FavoritePlace[]>([]);

  const load = useCallback(async () => {
    try {
      setFavs(await listFavorites());
    } catch {
      Alert.alert('Error', 'No se pudieron cargar los favoritos.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const unfav = async (p: FavoritePlace) => {
    try {
      await setFavorite(p.id, false);
      await load();
    } catch {
      Alert.alert('Error', 'No se pudo quitar de favoritos.');
    }
  };

  if (favs.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="heart" size={52} color={colors.turquoise} />
        <Text style={s.emptyTitle}>Aún no tienes favoritos</Text>
        <Text style={s.emptyText}>Abre cualquier lugar de un viaje y pulsa el corazón de arriba a la derecha para guardarlo aquí.</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      data={favs}
      keyExtractor={(p) => String(p.id)}
      renderItem={({ item: p }) => {
        const cat = getCategory(p.category);
        return (
          <Pressable style={s.card} onPress={() => router.push({ pathname: '/lugar', params: { tripId: String(p.tripId), placeId: String(p.id) } })}>
            <View style={[s.icon, { backgroundColor: cat.color }]}>
              <Ionicons name={cat.icon} size={22} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{p.name}</Text>
              <Text style={s.sub}>{cat.label} · {p.tripName}</Text>
              {p.address ? <Text style={s.sub} numberOfLines={1}>{p.address}</Text> : null}
            </View>
            <Pressable hitSlop={10} onPress={() => unfav(p)}>
              <Ionicons name="heart" size={26} color={colors.danger} />
            </Pressable>
          </Pressable>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
});
