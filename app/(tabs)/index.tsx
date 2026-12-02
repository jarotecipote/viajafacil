import { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { Trip, listTrips, deleteTrip, countPlaces, listPhotosForTrip } from '../../src/db';
import { removePhotoFile } from '../../src/photos';
import { formatDate, todayISO, daysBetween } from '../../src/dates';

function TripCard({ trip, places, onOpen, onDelete }: { trip: Trip; places: number; onOpen: () => void; onDelete: () => void }) {
  return (
    <Pressable style={s.card} onPress={onOpen}>
      <View style={s.cardIcon}>
        <Ionicons name="airplane" size={24} color={colors.white} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.cardTitle}>{trip.name}</Text>
        <Text style={s.cardSub}>{trip.destination}</Text>
        <Text style={s.cardSub}>
          {formatDate(trip.startDate)} - {formatDate(trip.endDate)}
        </Text>
        <Text style={s.cardSub}>{places === 1 ? '1 lugar guardado' : `${places} lugares guardados`}</Text>
      </View>
      <Pressable hitSlop={12} onPress={onDelete}>
        <Ionicons name="trash-outline" size={22} color={colors.danger} />
      </Pressable>
    </Pressable>
  );
}

export default function Inicio() {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setTrips(await listTrips());
      setCounts(await countPlaces());
      setError(null);
    } catch {
      setError('No se pudieron cargar los viajes.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const today = todayISO();
  const upcoming = trips.filter((t) => t.endDate >= today);
  const past = trips.filter((t) => t.endDate < today).reverse();
  const next = upcoming[0];

  const confirmDelete = (t: Trip) =>
    Alert.alert('Eliminar viaje', `¿Seguro que quieres eliminar "${t.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            const photos = await listPhotosForTrip(t.id);
            await deleteTrip(t.id);
            photos.forEach((p) => removePhotoFile(p.uri));
          } catch {
            Alert.alert('Error', 'No se pudo eliminar el viaje.');
          }
          load();
        },
      },
    ]);

  const open = (t: Trip) => router.push({ pathname: '/viaje/[id]', params: { id: String(t.id) } });

  let summary = '';
  if (next) {
    if (next.startDate <= today) summary = 'Viaje en curso';
    else {
      const d = daysBetween(today, next.startDate);
      summary = d === 1 ? 'Falta 1 día' : `Faltan ${d} días`;
    }
  }

  return (
    <View style={s.screen}>
      <FlatList
        data={[]}
        renderItem={null}
        ListHeaderComponent={
          <View>
            {error && <Text style={s.error}>{error}</Text>}

            <View style={s.hero}>
              <Text style={s.heroLabel}>Próximo viaje</Text>
              {next ? (
                <Pressable onPress={() => open(next)}>
                  <Text style={s.heroTitle}>{next.name}</Text>
                  <Text style={s.heroSub}>
                    {next.destination} · {formatDate(next.startDate)}
                  </Text>
                  <Text style={s.heroBadge}>{summary}</Text>
                </Pressable>
              ) : (
                <Text style={s.heroSub}>Todavía no tienes viajes próximos.</Text>
              )}
            </View>

            <Pressable style={s.newBtn} onPress={() => router.push('/nuevo-viaje')}>
              <Ionicons name="add-circle" size={26} color={colors.white} />
              <Text style={s.newBtnText}>Crear viaje nuevo</Text>
            </Pressable>

            <Text style={s.section}>Mis viajes</Text>
            {upcoming.length === 0 && <Text style={s.empty}>No hay viajes próximos.</Text>}
            {upcoming.map((t) => (
              <TripCard key={t.id} trip={t} places={counts[t.id] ?? 0} onOpen={() => open(t)} onDelete={() => confirmDelete(t)} />
            ))}

            <Text style={s.section}>Viajes anteriores</Text>
            {past.length === 0 && <Text style={s.empty}>No hay viajes anteriores.</Text>}
            {past.map((t) => (
              <TripCard key={t.id} trip={t} places={counts[t.id] ?? 0} onOpen={() => open(t)} onDelete={() => confirmDelete(t)} />
            ))}
          </View>
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hero: { backgroundColor: colors.primary, borderRadius: 18, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.turquoiseLight, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  heroTitle: { color: colors.white, fontSize: 22, fontWeight: '800' },
  heroSub: { color: colors.white, fontSize: 15, marginTop: 2 },
  heroBadge: { alignSelf: 'flex-start', backgroundColor: colors.turquoise, color: colors.white, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginTop: 10, overflow: 'hidden' },
  newBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.turquoise, borderRadius: 16, paddingVertical: 16, marginBottom: 8 },
  newBtnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 18, marginBottom: 10 },
  empty: { color: colors.muted, fontSize: 14, marginBottom: 6 },
  error: { color: colors.danger, marginBottom: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  cardIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
});
