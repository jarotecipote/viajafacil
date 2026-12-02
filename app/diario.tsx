import { useCallback, useState } from 'react';
import { ScrollView, View, Text, Image, Pressable, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../src/theme';
import { getCategory } from '../src/categories';
import { Place, Photo, listVisited, listPhotosForTrip } from '../src/db';
import { dateToISO, formatDate } from '../src/dates';

export default function Diario() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router = useRouter();
  const [visited, setVisited] = useState<Place[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          setVisited(await listVisited(Number(tripId)));
          setPhotos(await listPhotosForTrip(Number(tripId)));
        } catch {
          Alert.alert('Error', 'No se pudo cargar el diario.');
        }
      })();
    }, [tripId])
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {visited.length === 0 && (
        <View style={s.empty}>
          <Ionicons name="book" size={48} color={colors.turquoise} />
          <Text style={s.emptyTitle}>Todavía no has marcado visitas</Text>
          <Text style={s.emptyText}>Abre un lugar del viaje y pulsa "Marcar como visitado". Allí también puedes escribir un comentario y añadir fotos.</Text>
        </View>
      )}
      {visited.map((p) => {
        const cat = getCategory(p.category);
        const ph = photos.filter((x) => x.placeId === p.id);
        return (
          <Pressable key={p.id} style={s.card} onPress={() => router.push({ pathname: '/lugar', params: { tripId: String(p.tripId), placeId: String(p.id) } })}>
            <View style={s.head}>
              <View style={[s.icon, { backgroundColor: cat.color }]}>
                <Ionicons name={cat.icon} size={20} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{p.name}</Text>
                <Text style={s.sub}>
                  Visitado el {p.visitedAt ? formatDate(dateToISO(new Date(p.visitedAt))) : ''}
                </Text>
              </View>
            </View>
            {p.diaryNote ? <Text style={s.note}>{p.diaryNote}</Text> : null}
            {ph.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                {ph.map((x) => (
                  <Image key={x.id} source={{ uri: x.uri }} style={s.photo} />
                ))}
              </ScrollView>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  empty: { alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  note: { fontSize: 15, color: colors.text, marginTop: 10, lineHeight: 22 },
  photo: { width: 110, height: 110, borderRadius: 12, marginRight: 8, backgroundColor: colors.border },
});
