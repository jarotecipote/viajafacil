import { useCallback, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { useLocalSearchParams, Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { Trip, Place, getTrip, listPlaces } from '../../src/db';
import { formatDate, daysBetween } from '../../src/dates';
import { getCategory } from '../../src/categories';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

export default function DetalleViaje() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          setTrip(await getTrip(Number(id)));
          setPlaces(await listPlaces(Number(id)));
          setError(null);
        } catch {
          setError('No se pudieron cargar los datos del viaje.');
        } finally {
          setLoading(false);
        }
      })();
    }, [id])
  );

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.turquoise} />;
  if (!trip) return <Text style={{ padding: 24, color: colors.muted }}>{error ?? 'No se encontró el viaje.'}</Text>;

  const days = daysBetween(trip.startDate, trip.endDate) + 1;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Stack.Screen
        options={{
          title: trip.name,
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/nuevo-viaje', params: { id: String(trip.id) } })}>
              <Ionicons name="create-outline" size={26} color="#FFFFFF" />
            </Pressable>
          ),
        }}
      />
      <View style={s.card}>
        <Text style={s.title}>{trip.name}</Text>
        <Text style={s.dest}>{trip.destination}</Text>
        <Row label="Fechas" value={`${formatDate(trip.startDate)} - ${formatDate(trip.endDate)}`} />
        <Row label="Duración" value={days === 1 ? '1 día' : `${days} días`} />
        <Row label="Viajeros" value={String(trip.travelers)} />
        <Row label="Presupuesto" value={trip.budget !== null ? `${trip.budget} €` : 'Sin indicar'} />
        {trip.description ? <Row label="Descripción" value={trip.description} /> : null}
      </View>

      <Pressable style={s.diaryBtn} onPress={() => router.push({ pathname: '/diario', params: { tripId: String(trip.id) } })}>
        <Ionicons name="book" size={22} color={colors.primary} />
        <Text style={s.diaryText}>Diario de viaje</Text>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </Pressable>

      <Text style={s.section}>Lugares del viaje</Text>
      <Pressable style={s.addBtn} onPress={() => router.push({ pathname: '/lugar', params: { tripId: String(trip.id) } })}>
        <Ionicons name="add-circle" size={26} color={colors.white} />
        <Text style={s.addText}>Añadir lugar</Text>
      </Pressable>

      {places.length === 0 && <Text style={s.empty}>Todavía no has añadido ningún lugar a este viaje.</Text>}
      {places.map((p) => {
        const cat = getCategory(p.category);
        return (
          <Pressable
            key={p.id}
            style={s.place}
            onPress={() => router.push({ pathname: '/lugar', params: { tripId: String(trip.id), placeId: String(p.id) } })}
          >
            <View style={[s.placeIcon, { backgroundColor: cat.color }]}>
              <Ionicons name={cat.icon} size={22} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.placeName}>{p.name}</Text>
              <Text style={s.placeSub}>{cat.label}{p.address ? ` · ${p.address}` : ''}</Text>
            </View>
            {p.visited === 1 && <Ionicons name="checkmark-circle" size={20} color={colors.turquoise} />}
            {p.isFavorite === 1 && <Ionicons name="heart" size={18} color={colors.danger} />}
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.border },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  dest: { fontSize: 16, color: colors.turquoise, fontWeight: '600', marginBottom: 12 },
  row: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  rowLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  rowValue: { fontSize: 16, color: colors.text, marginTop: 2 },
  diaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 16, padding: 16, marginTop: 14, borderWidth: 1, borderColor: colors.border },
  diaryText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.primary },
  section: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 22, marginBottom: 10 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.turquoise, borderRadius: 16, paddingVertical: 15, marginBottom: 12 },
  addText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  placeIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  placeName: { fontSize: 16, fontWeight: '700', color: colors.text },
  placeSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
});
