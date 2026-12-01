import { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { colors } from '../../src/theme';
import { Trip, getTrip } from '../../src/db';
import { formatDate, daysBetween } from '../../src/dates';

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
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTrip(Number(id))
      .then(setTrip)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.turquoise} />;
  if (!trip) return <Text style={{ padding: 24, color: colors.muted }}>No se encontró el viaje.</Text>;

  const days = daysBetween(trip.startDate, trip.endDate) + 1;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16 }}>
      <Stack.Screen options={{ title: trip.name }} />
      <View style={s.card}>
        <Text style={s.title}>{trip.name}</Text>
        <Text style={s.dest}>{trip.destination}</Text>
        <Row label="Fechas" value={`${formatDate(trip.startDate)} - ${formatDate(trip.endDate)}`} />
        <Row label="Duración" value={days === 1 ? '1 día' : `${days} días`} />
        <Row label="Viajeros" value={String(trip.travelers)} />
        <Row label="Presupuesto" value={trip.budget !== null ? `${trip.budget} €` : 'Sin indicar'} />
        {trip.description ? <Row label="Descripción" value={trip.description} /> : null}
      </View>
      <View style={[s.card, { marginTop: 14 }]}>
        <Text style={s.soon}>Lugares, itinerario y diario de este viaje se añadirán en las siguientes fases.</Text>
      </View>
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
  soon: { fontSize: 14, color: colors.muted, lineHeight: 20 },
});
