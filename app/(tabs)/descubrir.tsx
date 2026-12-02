import { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator, Switch, Alert, Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { CATEGORIES, getCategory } from '../../src/categories';
import { Trip, Place, listTrips, listPlaces, createPlace, listOsmIds } from '../../src/db';
import { todayISO } from '../../src/dates';
import { FoundPlace, SearchError, searchByName, geocodeCity, searchAround, searchNearby, formatDistance } from '../../src/search';
import { openDirections } from '../../src/maps';

const AUTO_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'hotel' && c.id !== 'restaurante');
type Mode = 'nombre' | 'ciudad' | 'cerca';
const RADII = [1000, 2000, 5000];

export default function Descubrir() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>('nombre');
  const [query, setQuery] = useState('');
  const [nearDest, setNearDest] = useState(true);
  const [city, setCity] = useState('');
  const [cats, setCats] = useState<string[]>(['monumento', 'museo']);
  const [kind, setKind] = useState<'hotel' | 'restaurante'>('hotel');
  const [radius, setRadius] = useState(2000);
  const [centerId, setCenterId] = useState<number | null>(null); // null = destino del viaje
  const [tripPlaces, setTripPlaces] = useState<Place[]>([]);
  const [results, setResults] = useState<FoundPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  const trip = trips.find((t) => t.id === tripId) ?? null;

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const all = await listTrips();
          setTrips(all);
          setTripId((cur) => {
            if (cur !== null && all.some((t) => t.id === cur)) return cur;
            const today = todayISO();
            const next = all.find((t) => t.endDate >= today) ?? all[0];
            return next ? next.id : null;
          });
        } catch {
          setError('No se pudieron cargar tus viajes.');
        }
      })();
    }, [])
  );

  useEffect(() => {
    if (tripId === null) return;
    listOsmIds(tripId).then(setAdded).catch(() => setAdded([]));
    listPlaces(tripId)
      .then((ps) => setTripPlaces(ps.filter((p) => p.latitude !== null && p.longitude !== null)))
      .catch(() => setTripPlaces([]));
    const t = trips.find((x) => x.id === tripId);
    if (t) setCity(t.destination);
    setCenterId(null);
    setResults([]);
    setSearched(false);
    setError(null);
  }, [tripId]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    if (!trip) return;
    setError(null);
    setOpen(null);
    try {
      setLoading(true);
      let found: FoundPlace[];
      if (mode === 'nombre') {
        const q = query.trim();
        if (!q) return Alert.alert('Falta el nombre', 'Escribe el nombre del lugar que buscas.');
        found = await searchByName(nearDest ? `${q}, ${trip.destination}` : q);
      } else if (mode === 'ciudad') {
        const c = city.trim();
        if (!c) return Alert.alert('Falta la ciudad', 'Escribe la ciudad que quieres explorar.');
        if (cats.length === 0) return Alert.alert('Elige categorías', 'Marca al menos una categoría.');
        const pos = await geocodeCity(c);
        found = await searchAround(pos.lat, pos.lon, cats);
      } else {
        let lat: number;
        let lon: number;
        const center = tripPlaces.find((p) => p.id === centerId);
        if (center) {
          lat = center.latitude as number;
          lon = center.longitude as number;
        } else {
          const pos = await geocodeCity(trip.destination);
          lat = pos.lat;
          lon = pos.lon;
        }
        found = await searchNearby(lat, lon, kind, radius);
      }
      setResults(found);
      setSearched(true);
    } catch (e) {
      setResults([]);
      setSearched(false);
      setError(e instanceof SearchError ? e.message : 'Ha ocurrido un error inesperado en la búsqueda.');
    } finally {
      setLoading(false);
    }
  };

  const add = async (p: FoundPlace) => {
    if (!trip) return;
    try {
      await createPlace(trip.id, {
        name: p.name,
        category: p.category,
        address: p.address,
        notes: null,
        latitude: p.latitude,
        longitude: p.longitude,
        source: 'osm',
        website: p.website,
        openingHours: p.openingHours,
        osmId: p.osmId,
      });
      setAdded((a) => [...a, p.osmId]);
      listPlaces(trip.id)
        .then((ps) => setTripPlaces(ps.filter((x) => x.latitude !== null && x.longitude !== null)))
        .catch(() => {});
    } catch {
      Alert.alert('Error', 'No se pudo añadir el lugar al viaje.');
    }
  };

  const toggleCat = (id: string) => setCats((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const openUrl = (u: string) => {
    const url = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    Linking.openURL(url).catch(() => Alert.alert('No se pudo abrir el enlace'));
  };

  if (trips.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="compass" size={52} color={colors.turquoise} />
        <Text style={s.emptyTitle}>Primero crea un viaje</Text>
        <Text style={s.emptyText}>Los lugares que encuentres se añaden a un viaje. Ve a Inicio y pulsa "Crear viaje nuevo".</Text>
      </View>
    );
  }

  const modeBtn = (m: Mode, label: string) => (
    <Pressable style={[s.mode, mode === m && s.modeOn]} onPress={() => { setMode(m); setResults([]); setSearched(false); setError(null); }}>
      <Text style={[s.modeText, mode === m && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={s.label}>Añadir lugares a este viaje</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        {trips.map((t) => (
          <Pressable key={t.id} style={[s.tripChip, t.id === tripId && s.tripChipOn]} onPress={() => setTripId(t.id)}>
            <Text style={[s.tripChipText, t.id === tripId && { color: colors.white }]}>{t.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={s.modes}>
        {modeBtn('nombre', 'Por nombre')}
        {modeBtn('ciudad', 'Explorar')}
        {modeBtn('cerca', 'Hoteles y comer')}
      </View>

      {mode === 'nombre' && (
        <View>
          <TextInput style={s.input} value={query} onChangeText={setQuery} placeholder="Ej.: Museo del Prado" placeholderTextColor={colors.muted} returnKeyType="search" onSubmitEditing={run} />
          <View style={s.switchRow}>
            <Text style={s.switchText}>Buscar cerca de {trip?.destination}</Text>
            <Switch value={nearDest} onValueChange={setNearDest} trackColor={{ true: colors.turquoise }} />
          </View>
        </View>
      )}

      {mode === 'ciudad' && (
        <View>
          <TextInput style={s.input} value={city} onChangeText={setCity} placeholder="Ciudad" placeholderTextColor={colors.muted} />
          <Text style={[s.label, { marginTop: 12 }]}>Categorías</Text>
          <View style={s.chips}>
            {AUTO_CATEGORIES.map((c) => {
              const on = cats.includes(c.id);
              return (
                <Pressable key={c.id} style={[s.chip, on && { backgroundColor: c.color, borderColor: c.color }]} onPress={() => toggleCat(c.id)}>
                  <Ionicons name={c.icon} size={16} color={on ? colors.white : c.color} />
                  <Text style={[s.chipText, on && { color: colors.white }]}>{c.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {mode === 'cerca' && (
        <View>
          <Text style={s.label}>¿Qué buscas?</Text>
          <View style={s.chips}>
            {(['hotel', 'restaurante'] as const).map((k) => {
              const c = getCategory(k);
              const on = kind === k;
              return (
                <Pressable key={k} style={[s.chip, on && { backgroundColor: c.color, borderColor: c.color }]} onPress={() => setKind(k)}>
                  <Ionicons name={c.icon} size={16} color={on ? colors.white : c.color} />
                  <Text style={[s.chipText, on && { color: colors.white }]}>{k === 'hotel' ? 'Hoteles' : 'Restaurantes'}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[s.label, { marginTop: 12 }]}>Cerca de</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Pressable style={[s.tripChip, centerId === null && s.tripChipOn]} onPress={() => setCenterId(null)}>
              <Text style={[s.tripChipText, centerId === null && { color: colors.white }]}>Destino: {trip?.destination}</Text>
            </Pressable>
            {tripPlaces.map((p) => (
              <Pressable key={p.id} style={[s.tripChip, centerId === p.id && s.tripChipOn]} onPress={() => setCenterId(p.id)}>
                <Text style={[s.tripChipText, centerId === p.id && { color: colors.white }]}>{p.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={[s.label, { marginTop: 12 }]}>Distancia máxima</Text>
          <View style={s.chips}>
            {RADII.map((r) => (
              <Pressable key={r} style={[s.chip, radius === r && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setRadius(r)}>
                <Text style={[s.chipText, radius === r && { color: colors.white }]}>{r / 1000} km</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <Pressable style={[s.searchBtn, loading && { opacity: 0.6 }]} onPress={run} disabled={loading}>
        <Ionicons name="search" size={22} color={colors.white} />
        <Text style={s.searchText}>{loading ? 'Buscando...' : 'Buscar'}</Text>
      </Pressable>
      <Text style={s.hint}>Esta función necesita Internet.</Text>

      {loading && <ActivityIndicator style={{ marginTop: 16 }} color={colors.turquoise} />}
      {error && <Text style={s.error}>{error}</Text>}
      {searched && !loading && results.length === 0 && (
        <Text style={s.noRes}>No se han encontrado resultados. Prueba con otro nombre, otras categorías o más distancia.</Text>
      )}
      {mode === 'cerca' && searched && results.length > 0 && (
        <Text style={s.noRes}>OpenStreetMap no ofrece fotos, precios ni valoraciones. Para reservar, usa la web del establecimiento si la tiene.</Text>
      )}

      {results.map((p) => {
        const cat = getCategory(p.category);
        const isAdded = added.includes(p.osmId);
        const isOpen = open === p.key;
        return (
          <View key={p.key} style={s.card}>
            <Pressable style={s.cardTop} onPress={() => setOpen(isOpen ? null : p.key)}>
              <View style={[s.icon, { backgroundColor: cat.color }]}>
                <Ionicons name={cat.icon} size={20} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{p.name}</Text>
                <Text style={s.sub} numberOfLines={isOpen ? undefined : 2}>
                  {p.distanceM !== undefined ? `${formatDistance(p.distanceM)} · ` : ''}
                  {cat.label}{p.address ? ` · ${p.address}` : ''}
                </Text>
              </View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
            </Pressable>
            {isOpen && (
              <View style={s.details}>
                {p.openingHours ? <Text style={s.detail}>Horario: {p.openingHours}</Text> : null}
                {p.website ? (
                  <Pressable onPress={() => openUrl(p.website as string)}>
                    <Text style={[s.detail, { color: colors.primary, textDecorationLine: 'underline' }]}>Abrir página web</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => openDirections(p.latitude, p.longitude, p.name)}>
                  <Text style={[s.detail, { color: colors.primary, textDecorationLine: 'underline' }]}>Cómo llegar</Text>
                </Pressable>
                {!p.openingHours && !p.website ? <Text style={s.detail}>OpenStreetMap no tiene más información de este lugar.</Text> : null}
              </View>
            )}
            <Pressable style={[s.addBtn, isAdded && s.addBtnDone]} onPress={() => !isAdded && add(p)} disabled={isAdded}>
              <Ionicons name={isAdded ? 'checkmark-circle' : 'add-circle'} size={20} color={isAdded ? colors.turquoise : colors.white} />
              <Text style={[s.addText, isAdded && { color: colors.turquoise }]}>{isAdded ? 'Añadido al viaje' : 'Añadir al viaje'}</Text>
            </Pressable>
          </View>
        );
      })}

      <Text style={s.attr}>Datos © OpenStreetMap contributors</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 8 },
  tripChip: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, marginRight: 8 },
  tripChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tripChipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  modes: { flexDirection: 'row', backgroundColor: colors.turquoiseLight, borderRadius: 14, padding: 4, marginBottom: 14 },
  mode: { flex: 1, paddingVertical: 11, borderRadius: 11, alignItems: 'center' },
  modeOn: { backgroundColor: colors.primary },
  modeText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  switchText: { flex: 1, fontSize: 14, color: colors.text, marginRight: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  searchBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.turquoise, borderRadius: 16, paddingVertical: 15, marginTop: 16 },
  searchText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 6 },
  error: { color: colors.danger, marginTop: 14, fontSize: 14, lineHeight: 20 },
  noRes: { color: colors.muted, marginTop: 14, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginTop: 12, overflow: 'hidden' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  details: { paddingHorizontal: 14, paddingBottom: 10, gap: 6 },
  detail: { fontSize: 14, color: colors.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary, paddingVertical: 12 },
  addBtnDone: { backgroundColor: colors.turquoiseLight },
  addText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  attr: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 22 },
});
